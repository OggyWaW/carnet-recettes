import { tileColor, tileInitial } from '../domain/tile'
import './RecipeTile.css'

/** Remplace la photo absente : aplat de couleur et initiale en grand. Décoratif. */
export function RecipeTile({ id, name }: { id: string; name: string }) {
  return (
    <div className="recipe-tile" style={{ background: tileColor(id) }} aria-hidden="true">
      <span>{tileInitial(name)}</span>
    </div>
  )
}
