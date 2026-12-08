import { useEffect, useMemo, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { decodeShare } from '../domain/share'
import { CookingView } from './CookingMode'
import { RecipeView } from './RecipeDetail'

type Decoded = Awaited<ReturnType<typeof decodeShare>>

/**
 * Page d'un lien de partage : la recette voyage dans l'adresse, on la décode et on l'affiche
 * comme dans l'appli, en lecture seule, avec son mode cuisine.
 */
export function SharedRecipe({ cooking = false }: { cooking?: boolean }) {
  const { data = '' } = useParams()
  const [decoded, setDecoded] = useState<{ data: string; result: Decoded }>()

  useEffect(() => {
    let alive = true
    decodeShare(data).then((result) => alive && setDecoded({ data, result }))
    return () => {
      alive = false
    }
  }, [data])

  const photo = decoded?.result?.photo
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : undefined), [photo])
  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl)
  }, [photoUrl])

  if (!decoded || decoded.data !== data) return <main className="page" aria-busy="true" />
  const recipe = decoded.result?.recipe
  if (!recipe) {
    return (
      <main className="page recipe-detail__missing">
        <p>Ce lien de recette est incomplet. Demande à la personne de te le renvoyer.</p>
      </main>
    )
  }
  if (cooking) {
    if (recipe.steps.length === 0) return <Navigate to={`/partage/${data}`} replace />
    return <CookingView recipe={recipe} exitTo={`/partage/${data}`} />
  }
  return <RecipeView recipe={recipe} shared={{ data, photoUrl }} />
}
