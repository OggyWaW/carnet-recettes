// Lecture des fichiers XML Ciqual (format 2025 : <TABLE><ALIM>…</ALIM>…</TABLE>, une balise par ligne).

const ENTITIES = { '&lt;': '<', '&gt;': '>', '&amp;': '&', '&apos;': "'", '&quot;': '"' }

export function decodeEntities(s) {
  return s.replace(/&(lt|gt|amp|apos|quot);/g, (m) => ENTITIES[m])
}

/**
 * Enregistrements `<tag>` d'un fichier XML Ciqual, en objets champ → texte (espaces de bord retirés).
 * Un champ `<x missing=" " />` vaut ''.
 * @param {Iterable<string>} lines
 * @param {string} tag
 */
export function* readRecords(lines, tag) {
  const open = `<${tag}>`
  const close = `</${tag}>`
  let current = null
  for (const raw of lines) {
    const line = raw.trim()
    if (line === open) {
      current = {}
    } else if (line === close) {
      if (current) yield current
      current = null
    } else if (current) {
      const full = /^<(\w+)>(.*)<\/\1>$/.exec(line)
      if (full) {
        current[full[1]] = decodeEntities(full[2]).trim()
        continue
      }
      const empty = /^<(\w+)\b[^>]*\/>$/.exec(line)
      if (empty) current[empty[1]] = ''
    }
  }
}
