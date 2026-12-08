# Profil, journée et suivi — plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Savoir ce qu'on mange (calories, macros) et suivre son poids : une page Journée par jour, une page Suivi (poids, semaine, profil), une icône Profil en haut des quatre onglets, et un fichier `suivi.json` synchronisé par OneDrive.

**Architecture:** Logique pure dans `src/domain/tracking.ts` (journal, recopie, totaux) et `src/domain/body.ts` (poids, cible). Écriture locale dans `src/data/tracking.ts` (une ligne `meta` clé `suivi`, comme `data/week.ts`). Synchro : un troisième aller-retour `suivi.json` dans `src/sync/sync.ts`. `semaine.json` et sa règle des 21 jours ne changent pas.

**Tech Stack:** Vite 8, React 19, TypeScript, Dexie (`dexie-react-hooks`), React Router (HashRouter), Vitest + Testing Library, oxlint.

**Spec:** `docs/superpowers/specs/2026-12-08-profil-suivi-design.md`

## Global Constraints

- Tout le texte visible en français. Libellés exacts : « Suivi », « Réglages », « Noter mon poids », « tendance 7 j », « 1 mois », « 3 mois », « tout », « Cette semaine », « Mon profil », « Petit-déj », « Midi », « Soir », « En-cas », « pas mangé », « Récents », « prévu », « calculée », « Remplacer par les données de cet appareil ».
- Aucune nouvelle dépendance ; graphiques en SVG écrit à la main.
- Dexie reste en `version(1)` ; aucune nouvelle table.
- Ma part : `[0, 0.5, 1, 1.5, 2, 3, 4, 5, 6]`, 1 par défaut. Saisie à la main toujours à 1 part.
- Pesée : de 30 à 300 kg, une décimale, pas de date future, une par jour (id = la date).
- Cible : Mifflin-St Jeor `10 × kg + 6,25 × cm − 5 × âge + (homme ? 5 : −161)` × facteur d'activité (`sedentaire 1.2`, `legere 1.375`, `moderee 1.55`, `active 1.725`, `tres-active 1.9`), − 400 si `perdre-un-peu`, puis arrondi à 50. Âge = année en cours − année de naissance.
- Moyenne de poids : pesées des 7 derniers jours du calendrier (jour J et les 6 précédents).
- Ton neutre : pas de rouge, pas de « dépassé ».
- Vérifications : `npx vitest run <fichier>`, puis `npx vitest run`, `npx tsc -b`, `npm run lint` avant chaque commit. Commits terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Tests de navigateur uniquement sur `http://essai.localhost:5173/carnet-recettes/`, jamais sur l'onglet `localhost:5173` (vraies données).

## Review Focus

1. Deux appareils recopient le même repas passé, l'un après une correction « ½ part » : après fusion, une seule ligne, à ½ part. → test Task 4.
2. `suivi.json` distant illisible, mal formé ou de `version` 2 : le fichier distant n'est jamais réécrit, les données locales restent, la synchro des autres fichiers est faite. → test Task 4.
3. Recette supprimée après avoir été mangée : la Journée d'un jour passé garde son nom et ses kcal figées ; jamais figée → « ≈ » sans kcal. → test Task 1.
4. Aucune pesée ou profil incomplet : pas de cible, la page Suivi montre les invitations, la partie Semaine marche. → tests Task 2 et Task 8.
5. Table Ciqual pas encore chargée : la recopie n'a pas lieu (rien n'est figé à 0 kcal). → test Task 3.

---

### Task 1: Journal — types, lignes d'un jour, recopie

**Files:**
- Create: `src/domain/tracking.ts`, `src/domain/tracking.test.ts`

**Interfaces:**
- Consumes: `PlannedSlot`, `WeekState`, `Meal` (`domain/week.ts`) ; `computeNutrition` (`domain/nutrition.ts`) ; `Recipe`, `Food` (`domain/types.ts`) ; `nextTimestamp` (`domain/clock.ts`).
- Produces :
  ```ts
  export type Moment = 'petit-dej' | 'midi' | 'soir' | 'en-cas'
  export const MOMENTS: Moment[]            // dans cet ordre
  export const MOMENT_LABELS: Record<Moment, string> // « Petit-déj », « Midi », « Soir », « En-cas »
  export const PORTION_CHOICES = [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6]
  export const COPY_STAMP = '1970-01-01T00:00:00.000Z'
  export interface PortionValues { kcal: number; protein?: number; carbs?: number; fat?: number }
  export interface JournalEntry { id; date; moment: Moment; slotId?; recipeId?; name; portions: number; perPortion?: PortionValues; incomplete?: boolean; updatedAt; deletedAt? }
  export interface WeightEntry { id: string; date: string; kg: number; updatedAt: string; deletedAt?: string }
  export interface Profile { /* exactement la forme de la spec, section « Les données » */ }
  export interface TrackingState { profile?: Profile; weights: WeightEntry[]; entries: JournalEntry[] }
  export const EMPTY_TRACKING: TrackingState
  export const slotEntryId = (slotId: string) => `slot:${slotId}`
  export interface DayLine { id: string; moment: Moment; name: string; portions: number; slotId?: string; recipeId?: string; manual: boolean;
    kcal?: number; protein?: number; carbs?: number; fat?: number; incomplete: boolean } // valeurs déjà × portions ; kcal undefined = inconnu
  export function dayLines(state: TrackingState, week: WeekState, date: string, recipes: Map<string, Recipe>, foods: Map<string, Food> | undefined): DayLine[]
  export interface DayTotals { kcal: number; protein: number; carbs: number; fat: number; approx: boolean; eaten: boolean }
  export function dayTotals(lines: DayLine[]): DayTotals
  export function copyPastDays(state: TrackingState, week: WeekState, today: string, recipes: Map<string, Recipe>, foods: Map<string, Food>): TrackingState
  ```

- [ ] **Step 1: Write the failing tests** (`tracking.test.ts`, une recette `r` de 2 parts à 500 kcal/part via un `foods` de test, comme `nutrition.test.ts`)
  - `dayLines` montre un créneau sans ligne de journal comme ligne `slot:<id>`, 1 part, 500 kcal, `manual: false`.
  - une ligne `slot:<id>` à `portions: 0.5` remplace le créneau : 250 kcal, une seule ligne.
  - une ligne `slot:<id>` avec `deletedAt` : le créneau n'apparaît pas.
  - une saisie à la main `{ moment: 'petit-dej', perPortion: { kcal: 320 } }` : `manual: true`, 320 kcal, `incomplete: true` (macros vides).
  - lignes triées par `MOMENTS`, puis ordre d'ajout.
  - ligne passée figée dont la recette n'existe plus : nom et kcal figés gardés ; non figée et recette absente : `kcal: undefined`, `incomplete: true`.
  - `dayTotals` : somme, `approx` si une ligne est incomplète, `eaten` faux si toutes les lignes sont à 0 part ou s'il n'y en a pas.
  - `copyPastDays` crée `slot:<id>` pour un créneau d'hier, avec `perPortion.kcal === 500`, `portions: 1`, `updatedAt === COPY_STAMP` ; ne touche pas aux créneaux d'aujourd'hui.
  - `copyPastDays` ne recrée pas une ligne `slot:` supprimée et ne modifie pas une ligne déjà figée (résultat `toEqual` l'entrée).
  - `copyPastDays` fige une ligne passée sans `perPortion` : `updatedAt === new Date(Date.parse(old) + 1).toISOString()` ; deux appels successifs donnent le même état.

- [ ] **Step 2:** `npx vitest run src/domain/tracking.test.ts` → FAIL (module absent).
- [ ] **Step 3: Implement** in `src/domain/tracking.ts`. Valeurs d'une part en direct : `computeNutrition(recipe, foods).perServing`, `incomplete` si `missing.length > 0` ou `foods` absent. Une ligne avec `perPortion` utilise toujours `perPortion`. Les créneaux pris dans `week` sont ceux sans `deletedAt`.
- [ ] **Step 4:** même commande → PASS.
- [ ] **Step 5: Commit** `feat(suivi): journal des repas et recopie du planning`

### Task 2: Poids et cible

**Files:**
- Create: `src/domain/body.ts`, `src/domain/body.test.ts`

**Interfaces:**
- Consumes: `WeightEntry`, `Profile` (Task 1) ; `addDays` (`domain/week.ts`).
- Produces :
  ```ts
  export const ACTIVITY_FACTORS: Record<NonNullable<Profile['activity']>, number>
  export const ACTIVITY_LABELS: Record<NonNullable<Profile['activity']>, string> // « Sédentaire », « Légère », « Modérée », « Active », « Très active »
  export function liveWeights(weights: WeightEntry[]): WeightEntry[]           // sans supprimées, triées par date
  export function weightAverage(weights: WeightEntry[], date: string): number | undefined // 7 jours du calendrier finissant à `date`
  export function weightTrend(weights: WeightEntry[]): number | undefined     // moyenne au jour de la dernière pesée − moyenne 7 j plus tôt
  export function computedTarget(profile: Profile | undefined, weights: WeightEntry[], today: string): number | undefined
  export function activeTarget(profile: Profile | undefined, weights: WeightEntry[], today: string): { kcal: number; computed: boolean } | undefined
  export function isValidWeight(kg: number): boolean                         // 30 ≤ kg ≤ 300
  ```
- [ ] **Step 1: Write the failing tests**
  - `weightAverage` : pesées 80 (J-8), 79 (J-3), 78 (J) → 78,5 à J.
  - `weightTrend` : `undefined` sans pesée 7 jours avant la dernière.
  - `computedTarget` : homme, 180 cm, né en 1990, 80 kg, `moderee`, `garder`, `today = '2026-12-08'` → `(800 + 1125 − 180 + 5) × 1.55 = 2712,5` → 2700 ; même profil `perdre-un-peu` → 2312,5 → 2300.
  - femme : −161 au lieu de +5.
  - sans aucune pesée → `undefined` ; aucune pesée dans les 7 derniers jours → calcul avec la dernière pesée ; profil sans taille → `undefined`.
  - `activeTarget` : `mode: 'perso', value: 1900` → `{ kcal: 1900, computed: false }` ; `mode: 'off'` → `undefined`.
  - `isValidWeight(29.9)` faux, `isValidWeight(300)` vrai.
- [ ] **Step 2:** `npx vitest run src/domain/body.test.ts` → FAIL.
- [ ] **Step 3: Implement** in `src/domain/body.ts`. Arrondi à 50 : `Math.round(x / 50) * 50`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(suivi): moyenne de poids et cible de calories`

### Task 3: Données locales du suivi

**Files:**
- Create: `src/data/tracking.ts`, `src/data/tracking.test.ts`, `src/hooks/useJournalCopy.ts`
- Modify: `src/App.tsx` (appeler `useJournalCopy()` une fois)

**Interfaces:**
- Consumes: Tasks 1–2 ; `getWeek` (`data/week.ts`) ; `loadFoods` (`data/foods.ts`) ; `notifyLocalChange` (`data/changes.ts`) ; `nextTimestamp` ; `useToday`.
- Produces :
  ```ts
  export const TRACKING_KEY = 'suivi'
  export function getTracking(): Promise<TrackingState>        // EMPTY_TRACKING si absent ou mal formé
  export function useTracking(): TrackingState | undefined
  export function setPortions(line: DayLine, date: string, portions: number): Promise<void>
  export function addManualEntry(input: { date: string; moment: Moment; name: string; values: PortionValues }): Promise<void>
  export function addRecipeEntry(input: { date: string; moment: Moment; recipeId: string; name: string }): Promise<void>
  export function updateManualEntry(id: string, input: { name: string; values: PortionValues }): Promise<void>
  export function removeEntry(id: string): Promise<void>      // pose deletedAt
  export function saveWeight(date: string, kg: number, previousDate?: string): Promise<void>
  export function removeWeight(date: string): Promise<void>
  export function saveProfile(profile: Omit<Profile, 'updatedAt'>): Promise<void>
  export function recentManualEntries(state: TrackingState, limit = 8): JournalEntry[]
  export function runJournalCopy(today: string): Promise<void>
  ```
- [ ] **Step 1: Write the failing tests** (`fake-indexeddb` déjà en place par `src/test/setup.ts` ; `db.meta.clear()` avant chaque test)
  - `setPortions` sur une ligne de créneau crée `slot:<id>` avec `recipeId`, `name`, `moment` et `portions` ; un second appel la met à jour avec un `updatedAt` plus grand.
  - `saveWeight('2026-12-08', 78.4)` puis `saveWeight('2026-12-08', 78.1)` : une seule pesée, 78,1 ; `saveWeight('2026-12-07', 78.1, '2026-12-08')` supprime (marque) celle du 8 ; `removeWeight` puis `saveWeight` le même jour efface `deletedAt`.
  - `saveWeight` refuse (rejette) 25 kg et une date future.
  - `recentManualEntries` : 8 au plus, plus récentes d'abord, un seul « Café au lait » même écrit « café au lait ».
  - `runJournalCopy` sans table Ciqual chargeable (`loadFoods` rejette) ne change rien ; avec, crée la ligne du créneau d'hier.
  - chaque écriture appelle `notifyLocalChange` (via `onLocalChange`), `runJournalCopy` non.
- [ ] **Step 2:** `npx vitest run src/data/tracking.test.ts` → FAIL.
- [ ] **Step 3: Implement** `src/data/tracking.ts` sur le modèle de `data/week.ts` (`update(change)` dans une transaction `rw` sur `db.meta`). `runJournalCopy` : `loadFoods()` **avant** la transaction (pas de `fetch` dans une transaction Dexie), puis lecture recettes + semaine + suivi, `copyPastDays`, écriture seulement si l'état a changé. `useJournalCopy()` : `useEffect` sur `useToday()` qui appelle `runJournalCopy(today)` (erreurs ignorées).
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(suivi): données locales et recopie au lancement`

### Task 4: Synchro de suivi.json

**Files:**
- Modify: `src/sync/merge.ts`, `src/sync/merge.test.ts`, `src/sync/sync.ts`, `src/sync/sync.test.ts`, `src/sync/controller.ts`, `src/pages/Settings.tsx`, `src/pages/Settings.test.tsx`, `src/components/SyncBanner.tsx`

**Interfaces:**
- Consumes: Tasks 1, 3.
- Produces :
  ```ts
  // merge.ts
  export function mergeTracking(local: TrackingState, remote: TrackingState): TrackingState
  // sync.ts
  export interface RemoteTracking { version: 1; profile?: Profile; weights: WeightEntry[]; entries: JournalEntry[] }
  export type SyncResult = 'ok' | 'offline' | 'auth-required' | 'conflict-retry' | 'tracking-unreadable'
  export function replaceRemoteTracking(getToken: TokenProvider): Promise<void>
  // controller.ts
  export type SyncPhase = … | 'tracking-unreadable'
  export function replaceTracking(): Promise<void>
  ```
- [ ] **Step 1: Write the failing tests**
  - `mergeTracking` : entrées et pesées par `id` et `updatedAt` (`mergeBy`) ; profil au plus grand `updatedAt` ; profil absent d'un côté → celui de l'autre.
  - Review Focus 1 : local = `slot:a` à ½ part (`updatedAt` réel), distant = `slot:a` recopié (`COPY_STAMP`) → ½ part ; dans l'autre sens aussi.
  - `syncNow` avec `suivi.json` absent : le crée (`If-None-Match: *`) avec `version: 1` et l'état local.
  - `syncNow` avec `suivi.json` = `"pas du json"`, puis `{ entries: 3 }`, puis `{ version: 2, entries: [], weights: [] }` : résultat `'tracking-unreadable'`, aucun `put` sur `suivi.json`, `carnet.json` et `semaine.json` écrits, données locales intactes.
  - `syncNow` applique la recopie après fusion : un créneau d'hier dans `semaine.json` donne `slot:<id>` dans le `suivi.json` écrit.
  - `replaceRemoteTracking` écrit l'état local sans condition `If-Match`.
  - Settings, phase `tracking-unreadable` : texte « Le fichier de suivi sur OneDrive est illisible. Tes données de suivi restent sur cet appareil. » et bouton « Remplacer par les données de cet appareil » ; le bouton demande confirmation (`window.confirm`) puis appelle `replaceTracking`.
- [ ] **Step 2:** `npx vitest run src/sync src/pages/Settings.test.tsx` → FAIL.
- [ ] **Step 3: Implement.**
  - `roundTrip` : si `unreadableAsEmpty` est faux et que la lecture échoue, lever `new UnreadableFileError(file)` (nouvelle classe dans `sync.ts`).
  - `syncTrackingFile(graph, today)` : valider le JSON (objet, `entries` et `weights` listes, `version` absente ou 1), sinon `UnreadableFileError`. Charger `loadFoods()` avant l'aller-retour ; dans la transaction, fusionner, puis `copyPastDays` avec la semaine et les recettes locales.
  - `syncNow` : `suivi.json` en dernier, après les photos ; `UnreadableFileError` sur `suivi.json` → `'tracking-unreadable'` (sans `lastSync`) ; sur un autre fichier → l'erreur remonte comme aujourd'hui.
  - `controller.run` : `'tracking-unreadable'` → phase du même nom, pas de nouvel essai automatique. `replaceTracking()` appelle `replaceRemoteTracking(getToken)` puis `requestSync()`.
  - `SyncBanner` montre la phase avec un lien « Voir le détail » vers `/reglages`.
- [ ] **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(sync): synchroniser suivi.json sans jamais l'écraser`

### Task 5: Icône Profil, routes et en-têtes

**Files:**
- Create: `src/components/ProfileButton.tsx`, `src/components/ProfileButton.css`
- Modify: `src/App.tsx`, `src/pages/RecipeList.tsx` (+ test), `src/pages/Week.tsx`, `src/pages/Week.css`, `src/pages/Week.test.tsx`, `src/pages/Shopping.tsx`, `src/components/BottomNav.tsx`

**Interfaces:**
- Produces : `export function ProfileButton(): JSX.Element` — lien rond `to="/suivi"`, `aria-label="Profil et suivi"`, 44 px. Routes : `/suivi` → `Tracking` (Task 8), `/suivi/profil` → `ProfileForm` (Task 9), `/journee/:date` → `Day` (Task 7) ; d'ici là, `Placeholder`.
- [ ] **Step 1: Write the failing tests**
  - RecipeList (Mes recettes et Catalogue) : un lien « Profil et suivi » vers `/suivi`, plus de lien « Réglages ».
  - Week : lien « Profil et suivi » ; les boutons « Jours précédents », « Jours suivants » et « Aujourd’hui » sont dans le même bloc que « 8 → 17 déc. » ; chaque pastille de jour est un lien vers `/journee/AAAA-MM-JJ` (`'Auj. 8'` → `/journee/2026-12-08`).
  - Shopping : lien « Profil et suivi ».
  - BottomNav cachée sur `/suivi/profil`, visible sur `/suivi` et `/journee/2026-12-08`.
- [ ] **Step 2:** `npx vitest run src/pages src/components` → FAIL.
- [ ] **Step 3: Implement.** Week : le bloc `.week__nav` passe dans la ligne de `.week__range` (flex, flèches à droite), `ProfileButton` prend le coin haut droit ; la hauteur de l'en-tête ne change pas (vérifier en 375×667). La pastille devient `<h2><Link className="week__pill" …></h2>`. `HIDDEN_ON` gagne `/^\/suivi\/profil/`.
- [ ] **Step 4:** PASS, puis contrôle visuel sur l'essai en 375×812 : quatre onglets, icône au même endroit.
- [ ] **Step 5: Commit** `feat(suivi): icône Profil en haut des onglets`

### Task 6: RecipePicker utilisable hors planning

**Files:**
- Modify: `src/components/RecipePicker.tsx`, `src/components/RecipePicker.test.tsx`

**Interfaces:**
- Produces : props `{ date: string; title: string; onClose: () => void; meal?: Meal; onPick?: (recipe: Recipe) => void | Promise<void> }`. Sans `onPick`, comportement actuel (planifie sur `meal`, retire au second appui). Avec `onPick`, chaque appui appelle `onPick` et compte « 1 plat ajouté » ; pas de retrait, pas d'écriture dans le planning. `title` remplace le titre calculé (`Week` passe `${dayLabel(date)} · ${meal}`).
- [ ] **Step 1: Write the failing test** : avec `onPick`, un appui sur une carte appelle `onPick` avec la recette et `getWeek()` reste vide ; un double appui rapide n'appelle `onPick` qu'une fois.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS (tests existants du picker et de Week compris).
- [ ] **Step 5: Commit** `refactor(picker): choix de recette sans planifier`

### Task 7: Page Journée

**Files:**
- Create: `src/pages/Day.tsx`, `src/pages/Day.css`, `src/pages/Day.test.tsx`, `src/components/ManualEntrySheet.tsx`, `src/components/ManualEntrySheet.css`
- Modify: `src/App.tsx` (route `/journee/:date`)

**Interfaces:**
- Consumes: Tasks 1, 3, 6 ; `BottomSheet` ; `useBack('/semaine')` ; `isDate`, `addDays`, `longDayLabel`.
- Produces : `export function Day()` ; `ManualEntrySheet({ date, moment, entry?, recents, onClose })`.
- [ ] **Step 1: Write the failing tests** (date fixée au 2026-12-08)
  - En-tête « Mardi 8 décembre » (majuscule initiale), total kcal du jour et « P … g · G … g · L … g ».
  - Quatre sections dans l'ordre Petit-déj, Midi, Soir, En-cas ; le créneau du midi apparaît dans Midi avec « 1 part ».
  - Choisir « ½ part » dans le sélecteur de la ligne met à jour le total ; « 0 » affiche la ligne barrée avec « pas mangé » et la retire du total.
  - « + » de Petit-déj → « Saisir à la main » : nom « Café au lait », 320 kcal, « Ajouter » → ligne visible, total +320 ; kcal vide → bouton désactivé.
  - « Récents » : une saisie passée apparaît ; la toucher remplit nom et kcal.
  - Une saisie à la main se modifie et se supprime (« Supprimer ») ; une ligne de créneau n'a pas « Supprimer ».
  - « + » → « Une recette » ouvre le panneau ; choisir une recette ajoute une ligne à 1 part, la Semaine ne change pas.
  - Flèches ‹ › : `/journee/2026-12-07` et `/journee/2026-12-09` ; un jour futur affiche « prévu » à côté du total ; une date invalide affiche « Cette date n’existe pas. » avec un lien vers la Semaine.
  - Total avec ligne incomplète précédé de « ≈ ».
- [ ] **Step 2:** FAIL. **Step 3: Implement** (sélecteur de part : `<select>` natif avec `PORTION_CHOICES`, libellés « pas mangé », « ½ part », « 1 part », « 1 ½ part », « 2 parts »…). **Step 4:** PASS, puis contrôle visuel sur l'essai en 375×812.
- [ ] **Step 5: Commit** `feat(suivi): page Journée`

### Task 8: Page Suivi

**Files:**
- Create: `src/pages/Tracking.tsx`, `src/pages/Tracking.css`, `src/pages/Tracking.test.tsx`, `src/components/WeightChart.tsx`, `src/components/WeightSheet.tsx`, `src/domain/trackingWeek.ts`, `src/domain/trackingWeek.test.ts`
- Modify: `src/App.tsx` (route `/suivi`)

**Interfaces:**
- Consumes: Tasks 1–3 ; `weekStart`, `weekDays`.
- Produces :
  ```ts
  export interface WeekSummary { days: { date: string; totals: DayTotals; counted: boolean; planned: boolean }[];
    average?: { kcal: number; protein: number; carbs: number; fat: number; approx: boolean } }
  export function weekSummary(state: TrackingState, week: WeekState, start: string, today: string, recipes: Map<string, Recipe>, foods: Map<string, Food> | undefined): WeekSummary
  ```
- [ ] **Step 1: Write the failing tests**
  - `weekSummary` : moyenne sur les seuls jours passés avec `eaten` ; aujourd'hui et le futur `counted: false`, futur `planned: true` ; aucune journée comptée → `average` absent.
  - Suivi sans pesée ni profil : « Note ton poids » et « Remplis ton profil pour avoir une cible » ; la partie « Cette semaine » est là.
  - « Noter mon poids » : 78,4 (virgule acceptée) → « 78,4 kg » ; 25 → message « Entre un poids entre 30 et 300 kg. ».
  - Avec profil complet et pesée : « moy. … / 2 700 kcal » et « calculée » ; cible `off` → pas de « / … ».
  - Barres : une par jour lundi → dimanche, chacune lien vers `/journee/<date>` ; « ‹ » montre la semaine précédente.
  - Sélecteur de période « 1 mois | 3 mois | tout » (boutons à état `aria-pressed`).
  - Lien « Réglages » vers `/reglages` ; lien « Mon profil » vers `/suivi/profil`.
- [ ] **Step 2:** FAIL. **Step 3: Implement.** `WeightChart` : SVG, points des pesées et ligne de `weightAverage` à chaque jour pesé ; toucher un point ouvre `WeightSheet` en modification (« Supprimer » disponible). **Step 4:** PASS, contrôle visuel 375×812.
- [ ] **Step 5: Commit** `feat(suivi): page Suivi`

### Task 9: Formulaire du profil

**Files:**
- Create: `src/pages/ProfileForm.tsx`, `src/pages/ProfileForm.css`, `src/pages/ProfileForm.test.tsx`
- Modify: `src/App.tsx` (route `/suivi/profil`)

**Interfaces:**
- Consumes: `saveProfile`, `useTracking`, `computedTarget`, `ACTIVITY_LABELS`, `useBack('/suivi')`.
- [ ] **Step 1: Write the failing tests**
  - Champs : Taille (cm), Année de naissance, Sexe (Homme / Femme), Activité (cinq niveaux), But (« Garder mon poids » / « Perdre un peu »), Cible (« Calculée », « Mon chiffre », « Pas de cible »), trois champs facultatifs de macros (g/jour).
  - La cible calculée se met à jour en direct (« 2 700 kcal ») ; sans pesée : « Note ton poids pour calculer ta cible. »
  - « Mon chiffre » montre un champ kcal obligatoire.
  - « Enregistrer » appelle `saveProfile` et revient à `/suivi`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5: Commit** `feat(suivi): formulaire du profil`

### Task 10: Vérification finale

- [ ] `npx vitest run`, `npx tsc -b`, `npm run lint` : tout passe.
- [ ] Sur `http://essai.localhost:5173/carnet-recettes/` en 375×812 puis 375×667 : planifier un repas hier (Semaine), ouvrir la Journée d'hier depuis la pastille, passer à ½ part, ajouter un petit-déj à la main, noter un poids, remplir le profil, voir la cible et la barre du jour dans Suivi. Remettre `preset: desktop`.
- [ ] Lecture seule sur l'onglet de vraies données : la page Suivi s'ouvre, aucune erreur console.
- [ ] Commit éventuel des retouches ; pousser seulement via l'onglet terminal `c1`, après accord.
