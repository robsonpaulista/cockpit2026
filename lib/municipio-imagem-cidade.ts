/**
 * Busca uma foto real do município (preferência: prefeitura / perfil oficial),
 * via Google CSE (imagens) e fallback Wikipedia.
 */

const CSE_ENDPOINT = 'https://www.googleapis.com/customsearch/v1'

export type MunicipioImagemResultado = {
  url: string
  fonte: 'google_prefeitura' | 'google_cidade' | 'wikipedia' | 'fallback'
  titulo?: string | null
  contexto?: string | null
}

type CseImageItem = {
  title?: string
  link?: string
  displayLink?: string
  image?: {
    contextLink?: string
    thumbnailLink?: string
    width?: number
    height?: number
  }
}

type CseImageResponse = {
  items?: CseImageItem[]
  error?: { message?: string }
}

const cache = new Map<string, { at: number; value: MunicipioImagemResultado | null }>()
const CACHE_TTL_MS = 1000 * 60 * 60 * 12

function getCseKey(): string | undefined {
  return process.env.GOOGLE_CSE_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || undefined
}

function getCseId(): string | undefined {
  return process.env.GOOGLE_CSE_ID?.trim() || process.env.GOOGLE_PROGRAMMABLE_SEARCH_CX?.trim() || undefined
}

function cacheKey(municipio: string): string {
  return municipio
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function urlPareceImagem(url: string): boolean {
  try {
    const u = new URL(url)
    if (!/^https?:$/i.test(u.protocol)) return false
    const path = u.pathname.toLowerCase()
    if (/\.(jpe?g|png|webp|gif)(\?|$)/i.test(path)) return true
    // CSE às vezes devolve URLs sem extensão (CDN)
    return Boolean(u.hostname)
  } catch {
    return false
  }
}

function pontuarItemOficial(item: CseImageItem): number {
  const blob = `${item.title ?? ''} ${item.displayLink ?? ''} ${item.image?.contextLink ?? ''}`.toLowerCase()
  let score = 0
  if (/prefeitura|pref\.|gov\.br|municipio|município|camara|câmara/.test(blob)) score += 5
  if (/\.pi\.gov\.br|prefeitura/.test(blob)) score += 4
  if (/vista|cidade|centro|pra[cç]a|orla|paisagem|panor[aâ]mica/.test(blob)) score += 2
  if (/facebook|instagram|whatsapp|tiktok|logo|bras[aã]o|mapa|elei[cç]/.test(blob)) score -= 3
  const w = item.image?.width ?? 0
  const h = item.image?.height ?? 0
  if (w >= 800 || h >= 500) score += 1
  return score
}

async function buscarGoogleImagens(
  query: string,
  fonte: 'google_prefeitura' | 'google_cidade',
): Promise<MunicipioImagemResultado | null> {
  const apiKey = getCseKey()
  const cx = getCseId()
  if (!apiKey || !cx) return null

  const params = new URLSearchParams({
    key: apiKey,
    cx,
    q: query,
    searchType: 'image',
    num: '8',
    gl: 'br',
    lr: 'lang_pt',
    safe: 'active',
    imgType: 'photo',
    imgSize: 'large',
    hl: 'pt-BR',
  })

  const res = await fetch(`${CSE_ENDPOINT}?${params.toString()}`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  const data = (await res.json()) as CseImageResponse
  if (!res.ok || !data.items?.length) return null

  const ordenados = [...data.items]
    .filter((item) => item.link && urlPareceImagem(item.link))
    .sort((a, b) => pontuarItemOficial(b) - pontuarItemOficial(a))

  const melhor = ordenados[0]
  if (!melhor?.link) return null

  return {
    url: melhor.link,
    fonte,
    titulo: melhor.title ?? null,
    contexto: melhor.image?.contextLink ?? melhor.displayLink ?? null,
  }
}

async function buscarWikipediaImagem(municipio: string): Promise<MunicipioImagemResultado | null> {
  const candidatos = [
    `${municipio} (Piauí)`,
    `${municipio}, Piauí`,
    municipio,
  ]

  for (const titulo of candidatos) {
    try {
      const res = await fetch(
        `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titulo)}`,
        {
          headers: {
            Accept: 'application/json',
            'Api-User-Agent': 'CockpitX/1.0 (atendimento-fluxo; contato interno)',
          },
          next: { revalidate: 86400 },
        },
      )
      if (!res.ok) continue
      const data = (await res.json()) as {
        type?: string
        title?: string
        originalimage?: { source?: string }
        thumbnail?: { source?: string }
        content_urls?: { desktop?: { page?: string } }
      }
      if (data.type === 'disambiguation') continue
      const url = data.originalimage?.source || data.thumbnail?.source
      if (!url) continue
      return {
        url,
        fonte: 'wikipedia',
        titulo: data.title ?? municipio,
        contexto: data.content_urls?.desktop?.page ?? null,
      }
    } catch {
      /* tenta próximo */
    }
  }
  return null
}

/** Foto real da cidade; cache em memória por processo. */
export async function buscarImagemMunicipio(municipio: string): Promise<MunicipioImagemResultado | null> {
  const nome = municipio.trim()
  if (!nome) return null

  const key = cacheKey(nome)
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value

  let resultado: MunicipioImagemResultado | null = null

  try {
    resultado = await buscarGoogleImagens(
      `Prefeitura Municipal de ${nome} Piauí`,
      'google_prefeitura',
    )
  } catch {
    resultado = null
  }

  if (!resultado) {
    try {
      resultado = await buscarGoogleImagens(
        `${nome} Piauí cidade foto vista`,
        'google_cidade',
      )
    } catch {
      resultado = null
    }
  }

  if (!resultado) {
    resultado = await buscarWikipediaImagem(nome)
  }

  cache.set(key, { at: Date.now(), value: resultado })
  return resultado
}
