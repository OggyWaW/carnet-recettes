import { NavLink, useLocation } from 'react-router-dom'
import './BottomNav.css'

/** Écrans plein page (fiche, édition, mode cuisine, frigo, profil) : ils ont leur propre retour ou leurs actions en bas. */
const HIDDEN_ON = [/^\/recette\//, /^\/nouvelle/, /^\/frigo/, /^\/suivi\/profil/, /^\/partage\//]

const ICON = {
  width: 24,
  height: 24,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

export function BottomNav() {
  const { pathname } = useLocation()
  if (HIDDEN_ON.some((re) => re.test(pathname))) return null
  // Le « + » crée dans Mes recettes depuis Mes recettes, dans le Catalogue partout ailleurs.
  const space = pathname === '/' ? 'approuvee' : 'a-tester'

  return (
    <nav className="bottom-nav" aria-label="Navigation principale">
      <NavLink to="/" end className="bottom-nav__link">
        <svg {...ICON}>
          <path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z" />
          <path d="M9 8h6M9 12h6" />
        </svg>
        Mes recettes
      </NavLink>
      <NavLink to="/catalogue" className="bottom-nav__link">
        <svg {...ICON}>
          <path d="M3 5.5C5.5 4.5 8.5 4.5 12 6.5v13c-3.5-2-6.5-2-9-1z" />
          <path d="M21 5.5c-2.5-1-5.5-1-9 1v13c3.5-2 6.5-2 9-1z" />
        </svg>
        Catalogue
      </NavLink>
      <NavLink to={`/nouvelle?dans=${space}`} className="bottom-nav__add" aria-label="Ajouter une recette">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
      </NavLink>
      <NavLink to="/semaine" className="bottom-nav__link">
        <svg {...ICON}>
          <rect x="4" y="5" width="16" height="15" rx="3" />
          <path d="M4 10h16M9 3v4M15 3v4" />
        </svg>
        Semaine
      </NavLink>
      <NavLink to="/courses" className="bottom-nav__link">
        <svg {...ICON}>
          <path d="M4 6h2l2 11h10l2-8H7" />
          <circle cx="10" cy="20" r="1" />
          <circle cx="17" cy="20" r="1" />
        </svg>
        Courses
      </NavLink>
    </nav>
  )
}
