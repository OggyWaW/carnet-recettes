# Partager une recette — plan de mise en œuvre

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un bouton « Partager » sur la fiche envoie un lien qui ouvre la recette (photo, fiche, mode cuisine) en lecture seule, sans compte ni serveur.

**Architecture:** La recette (JSON compressé) et une photo réduite sont encodées en base64url dans le chemin `#/partage/<données>`. Une page `SharedRecipe` décode ces données et réutilise l'affichage de la fiche (`RecipeView` en mode partagé) et du mode cuisine (`CookingView`).

**Tech Stack:** Vite 8, React 19, TypeScript (erasableSyntaxOnly), react-router 7 (HashRouter), Dexie, Vitest + Testing Library (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-08-partage-recette-design.md`

## Global Constraints

- Lien : `${location.origin}${import.meta.env.BASE_URL}#/partage/<données>`. Les données ne sont jamais dans une requête au serveur.
- Données : `<recette>` ou `<recette>.<photo>`, chaque partie en base64url sans `=` (`A-Z a-z 0-9 - _`). `<recette>` = JSON `{ v: 1, r: <recette sans id, status, photoId, createdAt, updatedAt, deletedAt> }` compressé par `CompressionStream('deflate-raw')`. `<photo>` = octets bruts de l'image (pas de recompression).
- Photo : côté le plus long 480 px (choix du plan : la spec dit « 480 px de large », identique pour une photo en paysage), WebP qualité 0,5 ; si le navigateur ne sait pas produire du WebP (Safari rend du PNG), JPEG qualité 0,6.
- Textes exacts : bouton `aria-label="Partager la recette"` ; texte partagé `Recette : <nom>` ; repli presse-papiers `Lien copié` ; lien abîmé `Ce lien de recette est incomplet. Demande à la personne de te le renvoyer.`
- La page partagée n'affiche pas : Retour, Modifier, Partager, badge de statut, bloc catalogue, « Remettre dans le catalogue », Planifier, Ajouter aux courses, barre du bas.
- Commandes de contrôle : `npx vitest run`, `npx tsc -b`, `npm run lint`. Commits terminés par `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **iPhone (Safari) ne produit pas de WebP** : `toBlob('image/webp')` rend un PNG énorme. Attendu : repli JPEG 0,6 (test Task 2).
2. **Lien coupé par une messagerie** : la fin manque, le décodage échoue. Attendu : le message de lien abîmé, pas d'écran blanc (tests Task 1 et 3).
3. **Données décodées mais de mauvaise forme** (version 2, `steps` absent, `name` non texte) : attendu `null`, donc le même message (test Task 1).
4. **L'utilisateur ferme le menu de partage** (`AbortError`) : attendu rien d'affiché, ni « Lien copié » ni erreur (test Task 4).
5. **Photo pas encore téléchargée sur cet appareil** (`photoId` sans ligne dans `db.photos`) : attendu un lien sans photo, la tuile s'affiche (test Task 4).

---

### Task 1: Encodage et décodage du lien

**Files:**
- Create: `src/domain/share.ts`
- Test: `src/domain/share.test.ts`

**Interfaces:**
- Produces:
  - `encodeShare(recipe: Recipe, photo?: Blob): Promise<string>` → la partie `<données>` du lien.
  - `decodeShare(data: string): Promise<{ recipe: Recipe; photo?: Blob } | null>` → `null` pour tout échec. La recette rendue a `id: 'partage'`, `status: 'approuvee'`, `createdAt` et `updatedAt` à `''`, pas de `photoId`. Le Blob photo a le type détecté par ses premiers octets (`RIFF…WEBP` → `image/webp`, sinon `image/jpeg`).
  - `shareUrl(data: string): string` → le lien complet (contrainte globale).

- [ ] **Step 1: Write the failing tests** (fixture `CURRY`)

```ts
it('round-trips a recipe without its internal fields', async () => {
  const back = await decodeShare(await encodeShare({ ...CURRY, photoId: 'p', deletedAt: undefined }))
  expect(back?.recipe).toEqual({ ...CURRY, id: 'partage', status: 'approuvee', createdAt: '', updatedAt: '', photoId: undefined })
  expect(back?.photo).toBeUndefined()
})
it('round-trips the photo bytes and only uses link-safe characters', async () => {
  const webp = new Blob([new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80, 1, 2, 3])])
  const data = await encodeShare(CURRY, webp)
  expect(data).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
  const back = await decodeShare(data)
  expect(back?.photo?.type).toBe('image/webp')
  expect(new Uint8Array(await back!.photo!.arrayBuffer())).toEqual(new Uint8Array(await webp.arrayBuffer()))
})
it('returns null for a cut, garbled or foreign link', async () => {
  const data = await encodeShare(CURRY)
  expect(await decodeShare(data.slice(0, data.length / 2))).toBeNull()
  expect(await decodeShare('pas des données !')).toBeNull()
  expect(await decodeShare('')).toBeNull()
})
it('returns null for another version or a wrong shape', async () => {
  // helper de test : pack(obj) = même compression + base64url que encodeShare, sur un objet libre
  expect(await decodeShare(await pack({ v: 2, r: CURRY }))).toBeNull()
  expect(await decodeShare(await pack({ v: 1, r: { ...CURRY, steps: undefined } }))).toBeNull()
  expect(await decodeShare(await pack({ v: 1, r: { ...CURRY, name: 3 } }))).toBeNull()
})
it('builds the full link under the app base', () => {
  expect(shareUrl('abc')).toBe(`${location.origin}/carnet-recettes/#/partage/abc`)
})
```

`pack` est écrit dans le fichier de test avec `CompressionStream` ; `share.ts` n'exporte rien de plus pour les tests.

- [ ] **Step 2: Run** `npx vitest run src/domain/share.test.ts` — Expected: FAIL (module absent).

- [ ] **Step 3: Implement `src/domain/share.ts`.** Compression/décompression via `new Response(blob.stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()`. Base64url par `btoa`/`atob` sur des morceaux de 32 Ko (pas d'étalement `...` sur 30 000 octets). Validation : `v === 1`, `name` texte, `servings`, `prepMin`, `cookMin`, `restMin` nombres, `ingredients`, `steps`, `tags`, `equipment` tableaux, `remarks` texte (sinon `''`). Tout `try/catch` → `null`. Si `CompressionStream` manque dans jsdom, l'ajouter dans `src/test/setup.ts` depuis `node:stream/web`.

- [ ] **Step 4: Run** `npx vitest run src/domain/share.test.ts` — Expected: PASS.

- [ ] **Step 5: Commit** `feat(partage): encoder une recette dans un lien`

---

### Task 2: Photo réduite pour le lien

**Files:**
- Modify: `src/domain/photo.ts` (`resizePhoto` reçoit un 4e paramètre `type = 'image/jpeg'`, passé à `toBlob`)
- Test: `src/domain/photo.test.ts`

**Interfaces:**
- Produces: `sharePhoto(blob: Blob, resize: typeof resizePhoto = resizePhoto): Promise<Blob>` → `resize(blob, 480, 0.5, 'image/webp')` ; si le résultat n'est pas `image/webp`, `resize(blob, 480, 0.6, 'image/jpeg')`.

- [ ] **Step 1: Write the failing tests**

```ts
it('shrinks the shared photo to 480 px WebP', async () => {
  const resize = vi.fn(async () => new Blob([], { type: 'image/webp' }))
  await sharePhoto(new Blob(), resize)
  expect(resize).toHaveBeenCalledTimes(1)
  expect(resize).toHaveBeenCalledWith(expect.any(Blob), 480, 0.5, 'image/webp')
})
it('falls back to JPEG when the browser cannot make WebP', async () => {
  const resize = vi.fn(async (_b: Blob, _px?: number, _q?: number, type?: string) => new Blob([], { type: type === 'image/webp' ? 'image/png' : 'image/jpeg' }))
  expect((await sharePhoto(new Blob(), resize)).type).toBe('image/jpeg')
  expect(resize).toHaveBeenLastCalledWith(expect.any(Blob), 480, 0.6, 'image/jpeg')
})
```

- [ ] **Step 2: Run** `npx vitest run src/domain/photo.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `sharePhoto` and the `type` parameter.
- [ ] **Step 4: Run** the same command — Expected: PASS.
- [ ] **Step 5: Commit** `feat(partage): photo réduite pour le lien`

---

### Task 3: Page partagée et mode cuisine partagé

**Files:**
- Create: `src/pages/SharedRecipe.tsx`, `src/pages/SharedRecipe.test.tsx`
- Modify: `src/pages/RecipeDetail.tsx` (exporter `RecipeView`, prop `shared?: { data: string; photoUrl?: string }`)
- Modify: `src/pages/CookingMode.tsx` (exporter `CookingView`, prop `exitTo?: string` qui remplace le repli de `useBack`)
- Modify: `src/App.tsx` (routes), `src/components/BottomNav.tsx` (`HIDDEN_ON` + `/^\/partage\//`)

**Interfaces:**
- Consumes: `decodeShare` (Task 1).
- Produces: routes `/partage/:data` → `<SharedRecipe />` et `/partage/:data/cuisine` → `<SharedRecipe cooking />`.
- `SharedRecipe({ cooking?: boolean })` : décode `data` une fois (`useEffect`), garde l'URL objet de la photo (libérée au démontage). Pendant le décodage : `<main className="page" aria-busy="true" />`. Échec : message du lien abîmé. Recette sans étape en mode cuisine : rediriger vers la page partagée.
- `RecipeView` avec `shared` : photo `shared.photoUrl` (sinon tuile), masque tout ce que la contrainte globale liste ; « Mode cuisine » pointe vers `/partage/${data}/cuisine${partsQuery(...)}`.
- `CookingView` partagé : `exitTo = /partage/${data}${partsQuery(servings, recipe.servings)}`.

- [ ] **Step 1: Write the failing tests** (rendre avec `MemoryRouter` sur `/partage/<encodeShare(CURRY)>` et les deux routes ; stub `fetch` des aliments comme dans `RecipeDetail.test.tsx` ; `URL.createObjectURL` stubé)

```ts
it('shows the shared recipe read-only, without the app chrome', async () => {
  // titre CURRY.name visible, une étape de CURRY visible
  expect(screen.queryByRole('button', { name: 'Retour' })).toBeNull()
  expect(screen.queryByRole('link', { name: 'Modifier la recette' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Partager la recette' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Planifier' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Ajouter aux courses' })).toBeNull()
})
it('shows the photo from the link', async () => {
  // encodeShare(CURRY, webpBlob) → img alt `Photo : ${CURRY.name}` avec src 'blob:test'
})
it('opens the cooking mode and comes back to the shared page', async () => {
  // clic « Mode cuisine » → bouton « Quitter le mode cuisine » ; clic → titre CURRY.name
})
it('says the link is incomplete when the data is cut', async () => {
  // /partage/abc → texte exact du lien abîmé
})
```

- [ ] **Step 2: Run** `npx vitest run src/pages/SharedRecipe.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** the page, the props, the routes and `HIDDEN_ON`.
- [ ] **Step 4: Run** `npx vitest run` — Expected: all pass (les tests existants de `RecipeDetail` et `CookingMode` inchangés).
- [ ] **Step 5: Commit** `feat(partage): page de recette partagée`

---

### Task 4: Bouton « Partager » sur la fiche

**Files:**
- Create: `src/components/ShareButton.tsx`
- Modify: `src/pages/RecipeDetail.tsx` (bouton rond dans le héros, à gauche de « Modifier », classe `round-button recipe-detail__share`), `src/pages/RecipeDetail.css`
- Test: `src/pages/RecipeDetail.test.tsx`

**Interfaces:**
- Consumes: `encodeShare`, `shareUrl` (Task 1), `sharePhoto` (Task 2), `db.photos`.
- Produces: `ShareButton({ recipe }: { recipe: Recipe })`. Au clic : `aria-busy` pendant la préparation ; photo = `db.photos.get(recipe.photoId)?.blob` passée à `sharePhoto` (absente ou en échec → sans photo) ; puis `navigator.share({ title: recipe.name, text: 'Recette : ' + recipe.name, url })` s'il existe, sinon `navigator.clipboard.writeText(url)` et `Lien copié` dans un `role="status"`. `AbortError` : rien.

- [ ] **Step 1: Write the failing tests**

```ts
it('shares a link to the shared page', async () => {
  const share = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('navigator', { ...navigator, share })
  // fiche CURRY, clic « Partager la recette »
  await waitFor(() => expect(share).toHaveBeenCalledWith({ title: CURRY.name, text: `Recette : ${CURRY.name}`, url: expect.stringContaining('/carnet-recettes/#/partage/') }))
})
it('copies the link when the phone menu is missing', async () => {
  // navigator sans share, clipboard.writeText stubé → « Lien copié »
})
it('says nothing when the share menu is closed', async () => {
  // share rejette new DOMException('x', 'AbortError') → ni « Lien copié » ni alerte
})
it('shares without photo when the photo is not on this device', async () => {
  // CURRY avec photoId 'absente', db.photos vide → l'url décodée par decodeShare n'a pas de photo
})
```

- [ ] **Step 2: Run** `npx vitest run src/pages/RecipeDetail.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** `ShareButton` and place it. Héros : Retour à gauche, Partager et Modifier à droite, 8 px d'écart.
- [ ] **Step 4: Run** `npx vitest run`, `npx tsc -b`, `npm run lint` — Expected: all clean.
- [ ] **Step 5: Commit** `feat(partage): bouton Partager sur la fiche`

---

### Task 5: Essai dans le navigateur

- [ ] Sur `http://essai.localhost:5173/carnet-recettes/` (jamais l'onglet aux vraies données) : créer une recette avec photo, cliquer « Partager », relever le lien copié et sa longueur (attendu : moins de 45 000 caractères).
- [ ] Ouvrir ce lien dans un nouvel onglet : photo, fiche, parts réglables, mode cuisine, retour. Vérifier à 375 px de large (JS : `scrollWidth <= innerWidth`).
- [ ] Ouvrir le lien coupé de moitié : message du lien abîmé.
