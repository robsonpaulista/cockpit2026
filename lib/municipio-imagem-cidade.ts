/**
 * Busca uma foto real do município (preferência: prefeitura / perfil oficial),
 * via Google CSE (imagens) e fallback Wikipedia.
 */

const CSE_ENDPOINT = 'https://www.googleapis.com/customsearch/v1'
const WIKI_SUMMARY = 'https://pt.wikipedia.org/api/rest_v1/page/summary'
const WIKI_API = 'https://pt.wikipedia.org/w/api.php'
const WIKI_UA = 'CockpitX/1.0 (atendimento-fluxo; contato interno)'

/** Numerais romanos comuns em municípios do PI (ex.: Pedro II, Pio IX). */
const NUMERAIS_ROMANOS = new Set([
  'II',
  'III',
  'IV',
  'VI',
  'VII',
  'VIII',
  'IX',
  'XI',
  'XII',
])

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

/** Corrige "Pedro Ii" → "Pedro II" para bater com títulos da Wikipedia/IBGE. */
export function normalizarNomeMunicipioImagem(municipio: string): string {
  return municipio
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((parte) => {
      const upper = parte.toUpperCase()
      if (NUMERAIS_ROMANOS.has(upper)) return upper
      return parte
    })
    .join(' ')
}

function cacheKey(municipio: string): string {
  return normalizarNomeMunicipioImagem(municipio)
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

function pareceMapaOuBrasao(texto: string): boolean {
  return /mapa|map_of|locator|bras[aã]o|coat_of_arms|bandeira|flag_of|logo|selo|escudo/i.test(texto)
}

function pontuarItemOficial(item: CseImageItem): number {
  const blob = `${item.title ?? ''} ${item.displayLink ?? ''} ${item.image?.contextLink ?? ''} ${item.link ?? ''}`
  let score = 0
  if (/prefeitura|pref\.|gov\.br|municipio|município|camara|câmara/i.test(blob)) score += 5
  if (/\.pi\.gov\.br|prefeitura/i.test(blob)) score += 4
  if (/vista|cidade|centro|pra[cç]a|orla|paisagem|panor[aâ]mica|aerial|a[eé]rea/i.test(blob)) score += 2
  if (/facebook|instagram|whatsapp|tiktok|elei[cç]/i.test(blob)) score -= 3
  if (pareceMapaOuBrasao(blob)) score -= 8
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
    .filter((item) => item.link && urlPareceImagem(item.link) && !pareceMapaOuBrasao(`${item.title} ${item.link}`))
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

async function summaryWikipedia(titulo: string): Promise<MunicipioImagemResultado | null> {
  try {
    const res = await fetch(`${WIKI_SUMMARY}/${encodeURIComponent(titulo)}`, {
      headers: {
        Accept: 'application/json',
        'Api-User-Agent': WIKI_UA,
        'User-Agent': WIKI_UA,
      },
      next: { revalidate: 86400 },
    })
    if (!res.ok) return null
    const data = (await res.json()) as {
      type?: string
      title?: string
      originalimage?: { source?: string }
      thumbnail?: { source?: string }
      content_urls?: { desktop?: { page?: string } }
    }
    if (data.type === 'disambiguation') return null
    const url = data.originalimage?.source || data.thumbnail?.source
    if (!url) return null
    if (pareceMapaOuBrasao(`${data.title ?? ''} ${url}`)) return null
    return {
      url,
      fonte: 'wikipedia',
      titulo: data.title ?? titulo,
      contexto: data.content_urls?.desktop?.page ?? null,
    }
  } catch {
    return null
  }
}

async function buscarTitulosWikipedia(municipio: string): Promise<string[]> {
  const params = new URLSearchParams({
    action: 'opensearch',
    search: `${municipio} Piauí`,
    limit: '6',
    namespace: '0',
    format: 'json',
  })
  try {
    const res = await fetch(`${WIKI_API}?${params.toString()}`, {
      headers: {
        Accept: 'application/json',
        'Api-User-Agent': WIKI_UA,
        'User-Agent': WIKI_UA,
      },
      next: { revalidate: 86400 },
    })
    if (!res.ok) return []
    const data = (await res.json()) as unknown
    if (!Array.isArray(data) || !Array.isArray(data[1])) return []
    return (data[1] as unknown[]).filter((t): t is string => typeof t === 'string')
  } catch {
    return []
  }
}

async function buscarWikipediaImagem(municipio: string): Promise<MunicipioImagemResultado | null> {
  const candidatos = [
    `${municipio} (Piauí)`,
    `${municipio}, Piauí`,
    municipio,
  ]

  for (const titulo of candidatos) {
    const hit = await summaryWikipedia(titulo)
    if (hit) return hit
  }

  const sugeridos = await buscarTitulosWikipedia(municipio)
  const nomeNorm = cacheKey(municipio)
  const preferidos = sugeridos.filter((titulo) => {
    const t = cacheKey(titulo)
    return t.includes(nomeNorm) && /piaui/.test(t)
  })
  const restantes = sugeridos.filter((t) => !preferidos.includes(t))

  for (const titulo of [...preferidos, ...restantes]) {
    const hit = await summaryWikipedia(titulo)
    if (hit) return hit
  }

  return null
}

/** Foto real da cidade; cache em memória por processo. */
export async function buscarImagemMunicipio(municipio: string): Promise<MunicipioImagemResultado | null> {
  const nome = normalizarNomeMunicipioImagem(municipio)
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
        `"${nome}" Piauí cidade foto vista -mapa -brasão`,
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
