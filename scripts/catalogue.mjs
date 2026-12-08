/**
 * Catalogue de départ : contrôle les lots de recettes écrits dans catalogue/ et prépare le fichier d'import.
 *
 *   node scripts/catalogue.mjs find <mots>        cherche un aliment Ciqual (code et nom)
 *   node scripts/catalogue.mjs build [lot ...]    contrôle les lots et écrit public/import/catalogue.json
 *
 * Format d'un lot (catalogue/lot-01.mjs) : export default [{ n, name, tags, equipment, servings, prep, cook,
 * rest?, remarks?, ingredients: [[libellé, quantité, unité, codeCiqual?, grammesParUnité?]], steps: [texte] }].
 * Les calculs (poids par défaut, kcal) viennent du code de l'appli, chargé par Vite : rien n'est recopié.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createServer } from 'vite'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCES = join(ROOT, 'catalogue')
const OUT = join(ROOT, 'public', 'import', 'catalogue.json')
const UNITS = new Set(['g', 'ml', 'piece', 'cas', 'cac'])

const rows = JSON.parse(readFileSync(join(ROOT, 'public', 'ciqual.json'), 'utf8'))
const foods = new Map(rows.map(([code, name, group, kcal, protein, carbs, fat]) => [code, { code, name, group, kcal, protein, carbs, fat }]))
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function find(words) {
  const ws = words.map(plain)
  for (const f of foods.values()) if (ws.every((w) => plain(f.name).includes(w))) console.log(`${f.code}\t${f.kcal} kcal\t${f.name}`)
}

/** Catalogue : lots numérotés, recettes à tester. `mine` : les recettes maîtrisées de l'utilisateur. */
const CATALOGUE = { pattern: /^lot-\d+\.mjs$/, prefix: 'catalogue', status: 'a-tester', out: OUT }
const MINE = { pattern: /^mes-recettes\.mjs$/, prefix: 'perso', status: 'approuvee', out: join(ROOT, 'public', 'import', 'mes-recettes.json') }

async function build(only, { pattern, prefix, status, out } = CATALOGUE) {
  const vite = await createServer({ root: ROOT, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' })
  try {
    const { computeNutrition } = await vite.ssrLoadModule('/src/domain/nutrition.ts')
    const { toGrams } = await vite.ssrLoadModule('/src/domain/units.ts')
    const files = readdirSync(SOURCES).filter((f) => pattern.test(f) &&(only.length === 0 || only.includes(f)))
    const now = new Date().toISOString()
    const recipes = []
    const errors = []
    const seen = new Set()

    for (const file of files.sort()) {
      const lot = (await import(pathToFileURL(join(SOURCES, file)).href)).default
      for (const src of lot) {
        const where = `${file} n°${src.n} « ${src.name} »`
        const fail = (msg) => errors.push(`${where} : ${msg}`)
        if (seen.has(src.n)) fail('numéro déjà utilisé')
        seen.add(src.n)
        const id = `${prefix}-${String(src.n).padStart(3, '0')}`
        const ingredients = src.ingredients.map(([label, quantity, unit, ciqualCode, gramsPerUnit], i) => {
          if (!UNITS.has(unit)) fail(`unité inconnue « ${unit} » pour ${label}`)
          if (!(quantity > 0)) fail(`quantité invalide pour ${label}`)
          const food = ciqualCode ? foods.get(ciqualCode) : undefined
          if (ciqualCode && !food) fail(`code Ciqual inconnu ${ciqualCode} pour ${label}`)
          const line = { id: `${id}-i${i + 1}`, label, quantity, unit, ...(ciqualCode ? { ciqualCode } : {}), ...(gramsPerUnit ? { gramsPerUnit } : {}) }
          if (food && toGrams(line, food) === null) fail(`poids d'une pièce inconnu pour ${label} : ajouter les grammes par unité`)
          return line
        })
        const steps = src.steps.map((text, i) => {
          if ((text.match(/\{/g) ?? []).length !== (text.match(/\}/g) ?? []).length) fail(`accolades déséquilibrées, étape ${i + 1}`)
          if (/\{\s*[^\d\s]/.test(text)) fail(`marqueur sans nombre, étape ${i + 1}`)
          return { id: `${id}-s${i + 1}`, text }
        })
        if (steps.length < 3) fail('moins de 3 étapes')
        const recipe = {
          id,
          name: src.name,
          status,
          remarks: src.remarks ?? '',
          servings: src.servings,
          prepMin: src.prep,
          cookMin: src.cook,
          restMin: src.rest ?? 0,
          tags: src.tags,
          equipment: src.equipment,
          ingredients,
          steps,
          createdAt: now,
          updatedAt: now,
        }
        const { perServing, missing } = computeNutrition(recipe, foods)
        console.log(`${String(src.n).padStart(3)}  ${Math.round(perServing.kcal).toString().padStart(4)} kcal/part  ${src.name}${missing.length ? `   (hors calcul : ${missing.join(', ')})` : ''}`)
        recipes.push(recipe)
      }
    }

    if (errors.length) {
      console.error(`\n${errors.length} erreur(s) :\n- ${errors.join('\n- ')}`)
      process.exitCode = 1
      return
    }
    mkdirSync(dirname(out), { recursive: true })
    writeFileSync(out, JSON.stringify(recipes))
    console.log(`\n${recipes.length} recettes prêtes : ${out}`)
  } finally {
    await vite.close()
  }
}

const [command, ...args] = process.argv.slice(2)
if (command === 'find') find(args)
else if (command === 'build') await build(args)
else if (command === 'mine') await build([], MINE)
else console.log('Usage : node scripts/catalogue.mjs find <mots> | build [lot-01.mjs ...]')
