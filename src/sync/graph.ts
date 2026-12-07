/** Dossier d'application OneDrive (Apps/<nom de l'app>), seul accès accordé par Files.ReadWrite.AppFolder. */
export const APPROOT = 'https://graph.microsoft.com/v1.0/me/drive/special/approot'

/** Aucun jeton obtenu sans interaction : l'utilisateur doit se (re)connecter. */
export class AuthRequiredError extends Error {
  constructor() {
    super('Connexion Microsoft requise')
    this.name = 'AuthRequiredError'
  }
}

/** Réseau injoignable (fetch rejeté). */
export class OfflineError extends Error {
  constructor() {
    super('Hors ligne')
    this.name = 'OfflineError'
  }
}

export class GraphError extends Error {
  readonly status: number
  constructor(status: number, what: string) {
    super(`OneDrive : ${what} a échoué (${status})`)
    this.name = 'GraphError'
    this.status = status
  }
}

export type TokenProvider = () => Promise<string>

export interface DriveItem {
  eTag: string
  downloadUrl: string
}

export interface ChildItem {
  name: string
  lastModifiedDateTime: string
}

async function send(url: string, init: RequestInit = {}): Promise<Response> {
  try {
    return await fetch(url, init)
  } catch {
    throw new OfflineError()
  }
}

/** Client minimal de l'API Graph, chemins relatifs au dossier d'application. */
export function createGraph(getToken: TokenProvider) {
  async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const token = await getToken()
    const headers = { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` }
    const res = await send(`${APPROOT}:/${path}`, { ...init, headers })
    if (res.status === 401) throw new AuthRequiredError()
    return res
  }

  return {
    /** Métadonnées d'un fichier ; null s'il n'existe pas. */
    async getItem(path: string): Promise<DriveItem | null> {
      const res = await call(encodeURI(path))
      if (res.status === 404) return null
      if (!res.ok) throw new GraphError(res.status, `lecture de ${path}`)
      const json = await res.json()
      return { eTag: json.eTag, downloadUrl: json['@microsoft.graph.downloadUrl'] }
    },

    /** Contenu d'un fichier via son URL de téléchargement pré-authentifiée. */
    async download(item: DriveItem): Promise<Response> {
      const res = await send(item.downloadUrl, { cache: 'no-store' })
      if (!res.ok) throw new GraphError(res.status, 'téléchargement')
      return res
    },

    /** Écrit un fichier ; renvoie la réponse brute pour que l'appelant traite 409/412. */
    put(path: string, body: BodyInit, headers: Record<string, string>, query = ''): Promise<Response> {
      return call(`${encodeURI(path)}:/content${query}`, { method: 'PUT', body, headers })
    },

    /** Fichiers d'un dossier ; vide si le dossier n'existe pas encore. */
    async list(folder: string): Promise<ChildItem[]> {
      const res = await call(`${encodeURI(folder)}:/children?$select=name,lastModifiedDateTime&$top=999`)
      if (res.status === 404) return []
      if (!res.ok) throw new GraphError(res.status, `liste de ${folder}`)
      return (await res.json()).value
    },

    async remove(path: string): Promise<void> {
      const res = await call(encodeURI(path), { method: 'DELETE' })
      if (!res.ok && res.status !== 404) throw new GraphError(res.status, `suppression de ${path}`)
    },
  }
}

export type Graph = ReturnType<typeof createGraph>
