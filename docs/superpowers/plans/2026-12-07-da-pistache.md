# DA « Pistache » Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the whole app in the validated "Pistache" art direction: pistachio background, dark green ink, burgundy actions, Gabarito, photo mosaic.

**Architecture:** First swap the tokens in `src/styles/tokens.css` and the shared rules in `base.css`, then rework each component's CSS. Only `RecipeCard` (mosaic tile) and the `RecipeDetail` hero change their markup. They share a new `RecipeTile` component for recipes without a photo. Logic and data stay as they are.

**Tech Stack:** React 19, plain per-component CSS, Vitest + Testing Library, Playwright Python (e2e + screenshots).

**Spec:** `docs/superpowers/specs/2026-12-07-da-pistache-design.md`

## Global Constraints

- Palette:
  - background `#E4E9D8`, surface `#FFFFFF`
  - ink and outlines `#1D4733`, actions `#8A1F35`
  - rules `#CFD7C3`
  - cooking mode background `#12291F`
- Muted text: use **`#55635A`**, not the spec's `#66756B`. `#66756B` on `#E4E9D8` is only about 3.8:1, below AA. `#55635A` gives about 4.9:1.
- Danger red stays separate from burgundy: `--color-danger: #B3261E`.
- Single font, Gabarito 500/700/800. Headings use 800 with `letter-spacing: -0.03em`.
- Card shape: white border 4px, radius 26px, `box-shadow: 0 4px 0 #1D4733`. Pills are outlined `inset 0 0 0 2px #1D4733`; the active pill is solid green.
- No text, label, role or accessible name used by tests or `e2e/smoke.py` may change.
- Contrast: AA (4.5:1 body text, 3:1 large text and active outlines).

## Review Focus

1. **A light photo** (white plate) under the card title must keep the white text readable. The scrim must reach at least `rgba(15,30,22,.8)` at the bottom.
2. **A long name in a half-width tile** ("Gratin dauphinois de ma grand-mère aux cèpes") must wrap and clamp to 3 lines, without overflowing the tile.
3. **No photo and an empty name** must show a tile with `?`, never a blank tile. The same id must always get the same color.
4. **Keyboard focus** on a mosaic card must show a ring that stays visible on top of a dark photo (`outline: 3px solid #8A1F35; outline-offset: 3px`).
5. **Muted text and placeholders** on the pistachio background must reach at least 4.5:1, hence the `#55635A` constraint above.

---

### Task 1: Tokens, base, fonts, nav, theme and icons

**Files:**
- Modify: `src/styles/tokens.css`, `src/styles/base.css`
- Modify: `src/components/BottomNav.css`, `src/components/FilterChip.css`, `src/components/StatusBadge.css`
- Modify: `index.html` (fonts link, `theme-color`)
- Modify: `vite.config.ts:26-27` (`background_color: '#E4E9D8'`, `theme_color: '#1D4733'`)
- Modify: `scripts/build-icons.py`
- Regenerate: `public/icons/*.png`
- Modify: `public/favicon.svg`

**Interfaces:**
- Produces: these tokens, used by every later task.
  - Colors:
    - `--color-bg` `#E4E9D8`, `--color-surface` `#FFFFFF`
    - `--color-ink` `#1D4733`, `--color-primary` `#8A1F35`
    - `--color-muted` `#55635A`
    - `--color-border` `#1D4733`, `--color-border-soft` `#CFD7C3`
    - `--color-danger` `#B3261E`
  - Status colors:
    - `--color-approved-bg` `#FFFFFF`, `--color-approved-ink` `#1D4733`
    - `--color-totest-bg` `#8A1F35`, `--color-totest-ink` `#FFFFFF`
  - Fonts: `--font-display` and `--font-body`, both `'Gabarito', system-ui, sans-serif`.
  - Shapes: `--radius-card` `26px`, `--shadow-solid` `0 4px 0 #1D4733`.
  - Keep: the macro colors and the existing radii.

- [ ] **Step 1: Swap the tokens and fonts**
  - In `index.html`, the Google Fonts link becomes `family=Gabarito:wght@500;700;800&display=swap` and `theme-color` becomes `#1D4733`.
  - In `base.css`:
    - `.page-title` is 800, 44px, `-0.03em`.
    - `.button-primary` uses the burgundy background and radius 18px.
    - `.button-secondary` is white with `box-shadow: inset 0 0 0 2px var(--color-ink)`.
    - `:focus-visible` is `3px solid var(--color-primary)` with offset 3px.

- [ ] **Step 2: Rework the shared components**
  - Nav: the bar floats, white, `margin: 0 12px 10px`, radius 22px, `--shadow-solid`. The + button is a 54px square, radius 18px, burgundy.
  - FilterChip: outlined green pill. When `aria-pressed=true`, it turns solid green with pistachio text.
  - StatusBadge: uses the new approved and to-test tokens, with radius 999px.

- [ ] **Step 3: Update the icons**
  - In `build-icons.py`:
    - The icon background becomes `#1D4733`.
    - The pot stays `#E4E9D8`.
    - The steam turns `#C9536A`, a light burgundy readable on dark green.
  - Run `python scripts/build-icons.py`. Expect 4 lines `icon-192.png (192px)` … `apple-touch-icon.png (180px)`.
  - Apply the same colors to `public/favicon.svg`.

- [ ] **Step 4: Verify**
  - Run `npx vitest run`. Expected: everything passes, 122 tests.
  - Run `npm run lint`. Expected: no warnings.

- [ ] **Step 5: Commit** `style: apply Pistache tokens, font and icons`

### Task 2: Recipe mosaic and photo-less tile

**Files:**
- Create: `src/components/RecipeTile.tsx`, `src/components/RecipeTile.css`
- Test: `src/components/RecipeTile.test.tsx`
- Modify: `src/components/RecipeCard.tsx`, `src/components/RecipeCard.css`
- Modify: `src/pages/RecipeList.tsx` (only if the markup needs it), `src/pages/RecipeList.css`

**Interfaces:**
- Produces:
  - `tileColor(id: string): '#1D4733' | '#8A1F35'`: deterministic, based on a hash of `id`.
  - `tileInitial(name: string): string`: first character of the trimmed name, `toLocaleUpperCase('fr')`, or `'?'` if empty.
  - `RecipeTile({ id, name }: { id: string; name: string })`: an `aria-hidden` div filled with `tileColor`, showing the initial in Gabarito 800 at about 45% of the tile height, in `#E4E9D8`.
- `RecipeCard` uses `RecipeTile` in place of `PLACEHOLDER_COLORS`, which is removed.

- [ ] **Step 1: Write the failing tests** in `RecipeTile.test.tsx`

```tsx
it('gives the same colour to the same id', () => {
  expect(tileColor('abc')).toBe(tileColor('abc'))
})
it('uses both colours across ids', () => {
  const ids = Array.from({ length: 20 }, (_, i) => `id-${i}`)
  expect(new Set(ids.map(tileColor))).toEqual(new Set(['#1D4733', '#8A1F35']))
})
it('takes the upper-cased first letter, ? when empty', () => {
  expect(tileInitial('  œufs mimosa')).toBe('Œ')
  expect(tileInitial('   ')).toBe('?')
})
it('is hidden from screen readers', () => {
  const { container } = render(<RecipeTile id="x" name="Curry" />)
  expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  expect(container).toHaveTextContent('C')
})
```

- [ ] **Step 2: Run the tests**
  - Run `npx vitest run src/components/RecipeTile.test.tsx`.
  - Expected: FAIL, module not found.

- [ ] **Step 3: Implement `RecipeTile`, then the card markup**
  - The `Link.recipe-card` is a tile of fixed height: 196px by default, 168px when full width.
  - It contains the photo (`img` with `object-fit: cover`) or `RecipeTile`, both absolutely positioned.
  - `StatusBadge` sits at the top left (10px).
  - `.recipe-card__body` sits at the bottom over the scrim `linear-gradient(transparent, rgba(15,30,22,.8))`.
  - The name is white, 700, 18px, clamped to 3 lines (`-webkit-line-clamp: 3`).
  - The meta line is white at 90% opacity.
  - Keep the text `{kcal} kcal / part` and the duration exactly as they are.
  - Card shape: `--radius-card`, white 4px border, `--shadow-solid`.

- [ ] **Step 4: Lay out the mosaic** in `RecipeList.css`
  - `.recipe-list__items` is a 2-column grid with a 12px gap.
  - `li:first-child` spans `1 / -1`.
  - From `min-width: 760px`: use `repeat(auto-fill, minmax(220px, 1fr))` and set `.page.recipe-list { max-width: 1100px }`.
  - The title "Mes recettes" sits directly on the pistachio background.
  - The search field is white, radius 999px, height 48px, `--shadow-solid`.

- [ ] **Step 5: Run the tests**
  - Run `npx vitest run`. Expected: all pass, including `RecipeList.test.tsx` unchanged.

- [ ] **Step 6: Commit** `style: recipe mosaic with photo-less tile`

### Task 3: Recipe detail

**Files:**
- Modify: `src/pages/RecipeDetail.tsx`, `src/pages/RecipeDetail.css`
- Modify: `src/components/MacroPanel.css`, `src/components/ServingsStepper.css`
- Test: `src/pages/RecipeDetail.test.tsx`

**Interfaces:**
- Consumes: `RecipeTile` (Task 2).

- [ ] **Step 1: Write the failing test** in `RecipeDetail.test.tsx`
  - For a recipe without a photo, the hero shows the tile initial.
  - Assert `screen.getByTestId('hero')` has text content `C` for "Curry…".

- [ ] **Step 2: Run the test**
  - Run `npx vitest run src/pages/RecipeDetail.test.tsx`.
  - Expected: FAIL.

- [ ] **Step 3: Rework the hero and the detail styles**
  - Hero markup:
    - `data-testid="hero"`, height 270px, radius `0 0 40px 40px`.
    - Shows the photo, or `RecipeTile` instead of `.recipe-detail__hero-empty`.
    - `StatusBadge` moves from the title header into the hero, at the bottom left.
    - The round buttons are white, 40px.
  - Title: 800, 32px, green.
  - `.recipe-detail__times`: each item is a white pill, radius 16px. The `dd` is burgundy, 700, 18px.
  - Ingredient quantities are burgundy. Rules use `--color-border-soft`.
  - Stepper: green round buttons, 32px.
  - `MacroPanel`: white card.
  - Actions bar: white, top radius 22px. "Mode cuisine" is `button-primary`.

- [ ] **Step 4: Run the tests**
  - Run `npx vitest run`. Expected: all pass.

- [ ] **Step 5: Commit** `style: Pistache recipe detail`

### Task 4: Form, shopping list, settings, sync banner

**Files:**
- Modify: `src/pages/RecipeEdit.css`, `src/pages/Shopping.css`, `src/pages/Settings.css`, `src/components/SyncBanner.css`

- [ ] **Step 1: Rework the styles**
  - Sections and settings cards: white, radius 26px, `--shadow-solid`, padding 18px.
  - Inputs:
    - White, with a `--color-border-soft` border that turns `--color-ink` on focus.
    - Placeholder in `--color-muted`.
  - Chosen values in `.list-input__chips`: solid green with pistachio text. The × is pistachio.
  - Suggestions: outlined pills in the `FilterChip` style.
  - Shopping:
    - Checkboxes use `accent-color: var(--color-ink)`.
    - Group titles are green 800.
    - The counter text is muted.
  - SyncBanner: white pill with `--shadow-solid`. Errors use `--color-danger`.

- [ ] **Step 2: Verify**
  - Run `npx vitest run`. Expected: all pass.
  - Run `npm run lint`. Expected: clean.

- [ ] **Step 3: Commit** `style: Pistache form, shopping and settings`

### Task 5: Cooking mode

**Files:**
- Modify: `src/pages/CookingMode.css`

- [ ] **Step 1: Rework the styles**
  - Background `#12291F`, text `#EEF1E6`.
  - Timer clock and main button in burgundy, lightened to `#B8344F` for 3:1 against the dark background on large elements.
  - Secondary buttons outlined in `#EEF1E6`.

- [ ] **Step 2: Verify**
  - Run `npx vitest run src/pages/CookingMode.test.tsx`. Expected: pass.

- [ ] **Step 3: Commit** `style: Pistache cooking mode`

### Task 6: Full verification and release

- [ ] **Step 1: Remove the temporary mockup**
  - Delete `public/maquettes-da.html`.

- [ ] **Step 2: Run the full checks**
  - Run `npx vitest run; npm run lint; npm run build; python e2e/smoke.py`.
  - Expected: all tests pass, lint is clean, the build succeeds, and the e2e prints `OK : parcours complet réussi`.

- [ ] **Step 3: Check the screens visually**
  - Take screenshots at 390×844 and 1280×800.
  - Screens: list (with and without photo, with a long name), detail, form, shopping, settings, cooking mode.
  - Check every item of the Review Focus.

- [ ] **Step 4: Release**
  - Commit any fix found in Step 3.
  - Run `git push` in the user's terminal tab c1.
  - Wait for the GitHub Pages workflow `completed success`.
