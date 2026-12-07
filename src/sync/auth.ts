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

/** Ouvre la popup Microsoft ; à appeler depuis un clic (sinon la popup est bloquée). */
export async function signIn(): Promise<AccountInfo> {
  const a = await getApp()
  const result = await a.loginPopup({ scopes: SCOPES, prompt: 'select_account' })
  a.setActiveAccount(result.account)
  return result.account
}

/** Oublie le compte sur cet appareil ; les données locales et OneDrive restent. */
export async function signOut(): Promise<void> {
  const a = await getApp()
  const account = await currentAccount()
  await a.clearCache(account ? { account } : undefined)
  a.setActiveAccount(null)
}

/** Jeton sans interaction ; AuthRequiredError si l'utilisateur doit se reconnecter. */
export const getToken: TokenProvider = async () => {
  const a = await getApp()
  const account = await currentAccount()
  if (!account) throw new AuthRequiredError()
  try {
    return (await a.acquireTokenSilent({ scopes: SCOPES, account })).accessToken
  } catch (e) {
    if (!navigator.onLine) throw new OfflineError()
    if (e instanceof InteractionRequiredAuthError) throw new AuthRequiredError()
    // Jeton de rafraîchissement absent ou invalide : seule une reconnexion règle le problème.
    throw new AuthRequiredError()
  }
}
