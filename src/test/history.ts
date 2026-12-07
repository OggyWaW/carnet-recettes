/**
 * Les routeurs mémoire des tests n'écrivent pas history.state : on y place à la main
 * la position que react-router y noterait dans l'app (voir useBack).
 */
export function setHistoryIndex(idx: number): void {
  window.history.replaceState({ idx }, '')
}
