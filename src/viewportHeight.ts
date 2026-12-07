/**
 * Hauteur réellement visible, en --app-height.
 * Certains navigateurs mobiles calculent mal 100dvh juste après un rechargement (barre d'adresse
 * comptée d'un côté et pas de l'autre) : on mesure nous-mêmes, et à chaque changement.
 */
export function trackViewportHeight(win: Window = window): void {
  const set = () => win.document.documentElement.style.setProperty('--app-height', `${win.innerHeight}px`)
  set()
  win.addEventListener('resize', set)
  win.addEventListener('pageshow', set)
  win.addEventListener('orientationchange', set)
}
