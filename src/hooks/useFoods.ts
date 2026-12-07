import { useEffect, useState } from 'react'
import { loadFoods } from '../data/foods'
import type { Food } from '../domain/types'

/** Table des aliments ; undefined pendant le chargement ou si elle est indisponible. */
export function useFoods(): Map<string, Food> | undefined {
  const [foods, setFoods] = useState<Map<string, Food>>()
  useEffect(() => {
    let alive = true
    loadFoods()
      .then((m) => alive && setFoods(m))
      .catch(() => {
        /* Sans table, l'app reste utilisable : les valeurs nutritionnelles ne s'affichent pas. */
      })
    return () => {
      alive = false
    }
  }, [])
  return foods
}
