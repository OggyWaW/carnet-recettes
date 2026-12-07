import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge'

broadcastResponseToMainFrame().catch(() => {
  document.body.textContent = 'Connexion impossible. Ferme cette fenêtre et réessaie depuis les réglages.'
})
