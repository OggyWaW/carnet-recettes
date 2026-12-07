// Génère public/ciqual.json depuis les fichiers XML de la table Ciqual (ANSES).
//
// Source : Ciqual French food composition table 2025, équipe Ciqual / ANSES,
// https://doi.org/10.5281/zenodo.17550133 — licence CC BY 4.0.
//
// Usage : node scripts/build-ciqual.mjs <dossier contenant alim_*.xml, alim_grp_*.xml, compo_*.xml>

import { createReadStream, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { buildRows } from './ciqual-lib.mjs'
import { readRecords } from './ciqual-xml.mjs'

/** Codes de constituants Ciqual (const_*.xml). */
const CONST = {
  '328': 'kcal', // Energie, Règlement UE N° 1169/2011 (kcal/100 g)
  '25000': 'protein', // Protéines, N x facteur de Jones (g/100 g)
  '31000': 'carbs', // Glucides (g/100 g)
  '40000': 'fat', // Lipides (g/100 g)
}

const dir = process.argv[2]
if (!dir) {
  console.error('Usage : node scripts/build-ciqual.mjs <dossier XML Ciqual>')
  process.exit(1)
}

const find = (prefix) => {
  const name = readdirSync(dir).find((f) => f.startsWith(prefix) && f.endsWith('.xml'))
  if (!name) throw new Error(`Fichier ${prefix}*.xml introuvable dans ${dir}`)
  return join(dir, name)
}

async function* lines(path) {
  yield* createInterface({ input: createReadStream(path, 'utf8'), crlfDelay: Infinity })
}

async function collect(path, tag) {
  const out = []
  for await (const rec of readRecordsAsync(lines(path), tag)) out.push(rec)
  return out
}

/** Variante asynchrone de readRecords, ligne par ligne (compo_*.xml fait ~66 Mo). */
async function* readRecordsAsync(asyncLines, tag) {
  let buffer = []
  for await (const line of asyncLines) {
    buffer.push(line)
    if (line.trim() === `</${tag}>`) {
      yield* readRecords(buffer, tag)
      buffer = []
    }
  }
}

// Groupe = sous-groupe Ciqual (« légumes », « fruits », « fromages »…), utile pour les rayons de courses.
const subgroups = new Map()
for (const g of await collect(find('alim_grp_'), 'ALIM_GRP')) {
  if (!subgroups.has(g.alim_ssgrp_code)) subgroups.set(g.alim_ssgrp_code, g.alim_ssgrp_nom_fr || g.alim_grp_nom_fr)
}

const foods = new Map()
for (const a of await collect(find('alim_'), 'ALIM')) {
  if (!a.alim_code || !a.alim_nom_fr) continue
  foods.set(a.alim_code, { code: a.alim_code, name: a.alim_nom_fr, group: subgroups.get(a.alim_ssgrp_code) ?? 'Autres' })
}

for await (const c of readRecordsAsync(lines(find('compo_')), 'COMPO')) {
  const key = CONST[c.const_code]
  const food = key && foods.get(c.alim_code)
  if (food) food[key] = c.teneur
}

const rows = buildRows([...foods.values()])
const target = resolve('public/ciqual.json')
writeFileSync(target, JSON.stringify(rows))
console.log(`${rows.length} aliments écrits dans ${target} (${foods.size - rows.length} sans énergie écartés)`)
