import { NavLink, useLocation } from 'react-router-dom'
import './BottomNav.css'

/** Écrans plein page (fiche, édition, mode cuisine) : ils ont leurs propres actions en bas. */
const HIDDEN_ON = [/^\/recette\//, /^\/nouvelle/]

export function BottomNav() {
  const { pathname } = useLocation()
  if (HIDDEN_ON.some((re) => re.test(pathname))) return null

  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      <NavLink to="/" end className="bottom-nav__link">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z" />
          <path d="M9 8h6M9 12h6" />
        </svg>
        Recettes
      </NavLink>
      <NavLink to="/nouvelle" className="bottom-nav__add" aria-label="Ajouter une recette">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </NavLink>
      <NavLink to="/courses" className="bottom-nav__link">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h2l2 11h10l2-8H7" />
          <circle cx="10" cy="20" r="1" />
          <circle cx="17" cy="20" r="1" />
        </svg>
        Courses
      </NavLink>
    </nav>
  )
}
