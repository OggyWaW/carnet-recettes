import {
  createStandardPublicClientApplication,
  InteractionRequiredAuthError,
  type AccountInfo,
  type IPublicClientApplication,
} from '@azure/msal-browser'
import { AuthRequiredError, OfflineError, type TokenProvider } from './graph'

const CLIENT_ID = import.meta.env.VITE_MSAL_CLIENT_ID
const SCOPES = ['Files.ReadWrite.AppFolder']

/** Faux si l'app a été construite sans identifiant Microsoft : la synchro est alors absente. */
export const syncConfigured = Boolean(CLIENT_ID)

let app: Promise<IPublicClientApplication> | undefined

/**
 * Connexion par popup uniquement : la réponse d'une redirection MSAL arrive dans le fragment « # »,
 * déjà utilisé par HashRouter. La popup revient sur redirect.html, hors de l'app.
 */
function getApp(): Promise<IPublicClientApplication> {
  if (!CLIENT_ID) return Promise.reject(new Error('Synchronisation non configurée'))
  app ??= createStandardPublicClientApplication({
    auth: {
      clientId: CLIENT_ID,
      authority: 'https://login.microsoftonline.com/consumers',
      redirectUri: `${location.origin}${import.meta.env.BASE_URL}redirect.html`,
    },
    cache: { cacheLocation: 'localStorage' },
  })
  return app!
}

export async function currentAccount(): Promise<AccountInfo | null> {
  if (!syncConfigured) return null
  const a = await getApp()
  return a.getActiveAccount() ?? a.getAllAccounts()[0] ?? null
}

/**
 * Marqueur MSAL « interaction en cours ». Une popup bloquée par le navigateur peut le laisser en place :
 * chaque connexion suivante échoue alors avec interaction_in_progress jusqu'à la fermeture de l'onglet.
 */
const MSAL_INTERACTION_KEY = 'msal.interaction.status'

let pendingSignIn: Promise<AccountInfo> | undefined

/** Ouvre la popup Microsoft ; à appeler depuis un clic (sinon la popup est bloquée). Un double clic ne l'ouvre qu'une fois. */
export function signIn(): Promise<AccountInfo> {
  pendingSignIn ??= (async () => {
    const a = await getApp()
    const known = await currentAccount()
    // Aucune popup de cette page n'est ouverte : un marqueur restant est périmé.
    sessionStorage.removeItem(MSAL_INTERACTION_KEY)
    // Reconnexion : compte présélectionné. Si la session Microsoft est encore ouverte, la popup se ferme seule.
    const result = await a.loginPopup(
      known ? { scopes: SCOPES, loginHint: known.username } : { scopes: SCOPES, prompt: 'select_account' },
    )
    a.setActiveAccount(result.account)
    return result.account
  })().finally(() => {
    pendingSignIn = undefined
  })
  return pendingSignIn
}

/** Oublie le compte sur cet appareil ; les données locales et OneDrive restent. */
export async function signOut(): Promise<void> {
  const a = await getApp()
  const account = await currentAccount()
  await a.clearCache(account ? { account } : undefined)
  a.setActiveAccount(null)
}

/**
 * Jeton sans interaction. MSAL utilise le jeton de rafraîchissement (24 h maximum pour une appli web),
 * puis tente un renouvellement invisible avec la session Microsoft du navigateur.
 * AuthRequiredError seulement si Microsoft exige une interaction ; toute autre erreur (délai de l'iframe dépassé
 * au retour de l'arrière-plan, réseau instable…) est passagère et donne un nouvel essai automatique.
 */
export const getToken: TokenProvider = async () => {
  const a = await getApp()
  const account = await currentAccount()
  if (!account) throw new AuthRequiredError()
  try {
    return (await a.acquireTokenSilent({ scopes: SCOPES, account })).accessToken
  } catch (e) {
    if (!navigator.onLine) throw new OfflineError()
    if (e instanceof InteractionRequiredAuthError) throw new AuthRequiredError()
    console.warn('Renouvellement du jeton reporté', e)
    throw new OfflineError()
  }
}
