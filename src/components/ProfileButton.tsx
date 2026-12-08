import { Link } from 'react-router-dom'
import './ProfileButton.css'

/** Accès au Suivi (poids, repas, profil), au même endroit en haut à droite des quatre onglets. */
export function ProfileButton() {
  return (
    <Link to="/suivi" className="profile-button" aria-label="Profil et suivi">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="8.5" r="3.5" />
        <path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
      </svg>
    </Link>
  )
}
