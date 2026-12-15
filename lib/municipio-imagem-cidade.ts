/**
 * Busca foto real do município.
 * Ordem: Google CSE (se API ok) → busca web de imagens (DuckDuckGo/Bing) →
 * Commons → Wikipedia só como referência (não usa mapa-locator como foto).
 */

const CSE_ENDPOINT = 'https://www.googleapis.com/customsearch/v1'
const WIKI_SUMMARY = 'https://pt.wikipedia.org/api/rest_v1/page/summary'
const WIKI_API = 'https://pt.wikipedia.org/w/api.php'
const COMMONS_API = 'https://commons.wikimedia.org/w/api.php'
const DDG_HOME = 'https://duckduckgo.com/'
const DDG_IMAGES = 'https://duckduckgo.com/i.js'
const BING_IMAGES_ASYNC = 'https://www.bing.com/images/async'
const WIKI_UA = 'CockpitX/1.0 (atendimento-fluxo; contato interno)'
/** UA de navegador: DDG/Bing bloqueiam UA “bot” no GET. */
const WEB_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
/** Versão do cache — sobe ao mudar a estratégia de busca. */
const CACHE_VERSION = 'v4-validate'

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

/** Partículas que a Wikipedia mantém em minúsculas no título. */
const PARTICULAS_WIKI = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'del', 'di'])

export type MunicipioImagemFonte =
  | 'google_prefeitura'
  | 'google_cidade'
  | 'web_imagens'
  | 'wikipedia'
  | 'commons'
  | 'fallback'

export type MunicipioImagemResultado = {
  url: string | null
  fonte: MunicipioImagemFonte
  titulo?: string | null
  contexto?: string | null
  /** Página encontrada, mas sem foto útil (só mapa/brasão). */
  semFoto?: boolean
  /** URLs alternativas já normalizadas — o cliente tenta se a principal falhar. */
  candidatos?: string[]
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
const CACHE_TTL_OK_MS = 1000 * 60 * 60 * 12
const CACHE_TTL_MISS_MS = 1000 * 60 * 15

function getCseKey(): string | undefined {
  return process.env.GOOGLE_CSE_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || undefined
}

function getCseId(): string | undefined {
  return process.env.GOOGLE_CSE_ID?.trim() || process.env.GOOGLE_PROGRAMMABLE_SEARCH_CX?.trim() || undefined
}

function wikiHeaders(): HeadersInit {
  return {
    Accept: 'application/json',
    'Api-User-Agent': WIKI_UA,
    'User-Agent': WIKI_UA,
  }
}

/** Corrige "Pedro Ii" → "Pedro II" e "Buriti Dos Lopes" → "Buriti dos Lopes". */
export function normalizarNomeMunicipioImagem(municipio: string): string {
  return municipio
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((parte, indice) => {
      const upper = parte.toUpperCase()
      if (NUMERAIS_ROMANOS.has(upper)) return upper
      const lower = parte.toLocaleLowerCase('pt-BR')
      if (indice > 0 && PARTICULAS_WIKI.has(lower)) return lower
      if (!parte) return parte
      return lower.charAt(0).toLocaleUpperCase('pt-BR') + lower.slice(1)
    })
    .join(' ')
}

function cacheKey(municipio: string): string {
  return (
    CACHE_VERSION +
    ':' +
    normalizarNomeMunicipioImagem(municipio)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
  )
}

function urlPareceImagem(url: string): boolean {
  try {
    const u = new URL(url)
    if (!/^https?:$/i.test(u.protocol)) return false
    const path = u.pathname.toLowerCase()
    if (/\.(jpe?g|png|webp|gif)(\?|$)/i.test(path)) return true
    return Boolean(u.hostname)
  } catch {
    return false
  }
}

/** Remove UTM e normaliza thumbs da Wikimedia para URL estável (melhor no <img>). */
export function normalizarUrlImagemMunicipio(url: string): string {
  try {
    const u = new URL(url)
    ;['utm_source', 'utm_campaign', 'utm_content', 'utm_medium', 'utm_term'].forEach((k) => {
      u.searchParams.delete(k)
    })
    if (u.hostname === 'thumb.wikimedia.org') {
      u.hostname = 'upload.wikimedia.org'
    }
    // /thumb/.../langpt-960px-Arquivo.svg.png → /thumb/.../960px-Arquivo.svg.png
    u.pathname = u.pathname.replace(/\/lang[a-z]{2}-\d+px-/i, (m) => m.replace(/^\/lang[a-z]{2}-/i, '/'))
    return u.toString()
  } catch {
    return url
  }
}

function pareceMapaOuBrasao(texto: string): boolean {
  return /mapa|map_of|locator|municip|bras[aã]o|coat_of_arms|bandeira|flag_of|logo|selo|escudo|location_map|red_pog|portal\.svg|codex_icon/i.test(
    texto,
  )
}

function pontuarBlobFotoCidade(blob: string, width = 0, height = 0): number {
  let score = 0
  if (/prefeitura|pref\.|gov\.br|municipio|município|camara|câmara/i.test(blob)) score += 5
  if (/\.pi\.gov\.br|prefeitura|ferias\.tur\.br|conectapiaui|180graus|falapiaui/i.test(blob)) score += 4
  if (/vista|cidade|centro|pra[cç]a|orla|paisagem|panor[aâ]mica|aerial|a[eé]rea|foto|rua|praça/i.test(blob)) {
    score += 3
  }
  if (/facebook|instagram|whatsapp|tiktok|elei[cç]|youtube\.com|ytimg/i.test(blob)) score -= 3
  if (pareceMapaOuBrasao(blob)) score -= 12
  if (/wikipedia|wikimedia|commons/i.test(blob) && pareceMapaOuBrasao(blob)) score -= 20
  if (width >= 800 || height >= 500) score += 1
  if (width >= 1200 || height >= 700) score += 1
  return score
}

function pontuarItemOficial(item: CseImageItem): number {
  const blob = `${item.title ?? ''} ${item.displayLink ?? ''} ${item.image?.contextLink ?? ''} ${item.link ?? ''}`
  return pontuarBlobFotoCidade(blob, item.image?.width ?? 0, item.image?.height ?? 0)
}

/** Evita martelar CSE quando o projeto Cloud está sem a API (403). */
let cseDesabilitadaNesteProcesso = false

async function buscarGoogleImagens(
  query: string,
  fonte: 'google_prefeitura' | 'google_cidade',
): Promise<MunicipioImagemResultado | null> {
  const apiKey = getCseKey()
  const cx = getCseId()
  if (!apiKey || !cx || cseDesabilitadaNesteProcesso) return null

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
  if (res.status === 403 || data.error?.message?.includes('Custom Search')) {
    cseDesabilitadaNesteProcesso = true
    return null
  }
  if (!res.ok || data.error || !data.items?.length) return null

  const ordenados = [...data.items]
    .filter((item) => item.link && urlPareceImagem(item.link) && !pareceMapaOuBrasao(`${item.title} ${item.link}`))
    .sort((a, b) => pontuarItemOficial(b) - pontuarItemOficial(a))

  const melhor = ordenados[0]
  if (!melhor?.link || pontuarItemOficial(melhor) < 0) return null

  return {
    url: normalizarUrlImagemMunicipio(melhor.link),
    fonte,
    titulo: melhor.title ?? null,
    contexto: melhor.image?.contextLink ?? melhor.displayLink ?? null,
  }
}

type DdgImageResult = {
  title?: string
  image?: string
  url?: string
  thumbnail?: string
  width?: number | string
  height?: number | string
}

function extrairVqdDuckDuckGo(html: string): string | null {
  const patterns = [
    /vqd=([^&"']+)/i,
    /vqd":\s*"([^"]+)"/i,
    /vqd='\s*([^']+)'/i,
  ]
  for (const re of patterns) {
    const m = html.match(re)
    if (m?.[1]) return decodeURIComponent(m[1])
  }
  return null
}

async function obterVqdDuckDuckGo(query: string): Promise<string | null> {
  // POST costuma devolver vqd; GET recente cai em challenge/bot wall.
  try {
    const post = await fetch(DDG_HOME, {
      method: 'POST',
      headers: {
        Accept: 'text/html',
        'User-Agent': WEB_UA,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ q: query }),
      cache: 'no-store',
    })
    if (post.ok) {
      const vqd = extrairVqdDuckDuckGo(await post.text())
      if (vqd) return vqd
    }
  } catch {
    /* tenta GET */
  }

  try {
    const params = new URLSearchParams({ q: query, iax: 'images', ia: 'images' })
    const res = await fetch(`${DDG_HOME}?${params.toString()}`, {
      headers: {
        Accept: 'text/html',
        'User-Agent': WEB_UA,
      },
      cache: 'no-store',
    })
    if (!res.ok) return null
    return extrairVqdDuckDuckGo(await res.text())
  } catch {
    return null
  }
}

function ranquearFotosWeb(
  candidatos: Array<{ link: string; title?: string; contexto?: string; width?: number; height?: number }>,
): Array<{ link: string; title?: string; contexto?: string; score: number }> {
  return candidatos
    .map((item) => {
      const blob = `${item.title ?? ''} ${item.contexto ?? ''} ${item.link}`
      return {
        link: item.link,
        title: item.title,
        contexto: item.contexto,
        score: pontuarBlobFotoCidade(blob, item.width ?? 0, item.height ?? 0),
      }
    })
    .filter(
      (item) =>
        item.link &&
        urlPareceImagem(item.link) &&
        item.score >= 0 &&
        !pareceMapaOuBrasao(`${item.title ?? ''} ${item.link}`),
    )
    .sort((a, b) => b.score - a.score)
}

/** Confirma que a URL responde como imagem utilizável (evita cachear link morto/hotlink). */
async function urlImagemAcessivel(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'User-Agent': WEB_UA,
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    })
    if (!res.ok) return false
    const ct = (res.headers.get('content-type') || '').toLowerCase()
    const buf = await res.arrayBuffer()
    if (buf.byteLength < 1500) return false
    if (ct.startsWith('image/')) return true
    // Alguns CDNs respondem octet-stream; aceita se o payload parece bitmap.
    if (ct.includes('octet-stream') || ct === '') return buf.byteLength > 4000
    return false
  } catch {
    return false
  }
}

async function escolherPrimeiraFotoValida(
  candidatos: Array<{ link: string; title?: string; contexto?: string; width?: number; height?: number }>,
  nome: string,
): Promise<MunicipioImagemResultado | null> {
  const ranqueados = ranquearFotosWeb(candidatos).slice(0, 10)
  if (ranqueados.length === 0) return null

  const urlsOk: string[] = []
  let melhorTitulo: string | null = nome
  let melhorContexto: string | null = null

  for (const item of ranqueados) {
    const url = normalizarUrlImagemMunicipio(item.link)
    if (urlsOk.includes(url)) continue
    const ok = await urlImagemAcessivel(url)
    if (!ok) continue
    if (urlsOk.length === 0) {
      melhorTitulo = item.title ?? nome
      melhorContexto = item.contexto ?? null
    }
    urlsOk.push(url)
    if (urlsOk.length >= 5) break
  }

  if (urlsOk.length === 0) return null

  return {
    url: urlsOk[0] ?? null,
    fonte: 'web_imagens',
    titulo: melhorTitulo,
    contexto: melhorContexto,
    candidatos: urlsOk,
  }
}

async function buscarDuckDuckGoImagens(query: string, nome: string): Promise<MunicipioImagemResultado | null> {
  const vqd = await obterVqdDuckDuckGo(query)
  if (!vqd) return null

  const params = new URLSearchParams({
    l: 'br-pt',
    o: 'json',
    q: query,
    vqd,
    f: ',,,,,',
    p: '1',
  })
  const res = await fetch(`${DDG_IMAGES}?${params.toString()}`, {
    headers: {
      Accept: 'application/json',
      'User-Agent': WEB_UA,
      Referer: DDG_HOME,
    },
    cache: 'no-store',
  })
  if (!res.ok) return null
  const data = (await res.json()) as { results?: DdgImageResult[] }
  const items = data.results ?? []
  if (items.length === 0) return null

  return escolherPrimeiraFotoValida(
    items.map((item) => ({
      link: item.image?.trim() || '',
      title: item.title,
      contexto: item.url,
      width: Number(item.width) || 0,
      height: Number(item.height) || 0,
    })),
    nome,
  )
}

async function buscarBingImagens(query: string, nome: string): Promise<MunicipioImagemResultado | null> {
  const params = new URLSearchParams({
    q: query,
    first: '0',
    count: '30',
    qft: '+filterui:photo-photo',
    mmasync: '1',
  })
  const res = await fetch(`${BING_IMAGES_ASYNC}?${params.toString()}`, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
      'User-Agent': WEB_UA,
    },
    cache: 'no-store',
  })
  if (!res.ok) return null
  const html = await res.text()

  const urls: string[] = []
  const patterns = [
    /murl&quot;:&quot;([^&]+)&quot;/g,
    /"murl":"([^"]+)"/g,
    /murl\\":\\"([^\\]+)\\"/g,
  ]
  for (const re of patterns) {
    for (const match of html.matchAll(re)) {
      let raw = match[1] ?? ''
      try {
        raw = decodeURIComponent(raw.replace(/\\u0026/g, '&'))
      } catch {
        raw = raw.replace(/\\u0026/g, '&')
      }
      if (raw.startsWith('http') && !urls.includes(raw)) urls.push(raw)
    }
  }

  const candidatos = urls.slice(0, 25).map((link) => ({
    link,
    title: nome,
    contexto: `https://www.bing.com/images/search?q=${encodeURIComponent(query)}`,
  }))

  return escolherPrimeiraFotoValida(candidatos, nome)
}

/** Busca web de imagens (DuckDuckGo + Bing) — fotos reais da cidade. */
async function buscarWebImagens(municipio: string): Promise<MunicipioImagemResultado | null> {
  const nome = normalizarNomeMunicipioImagem(municipio)
  const nomeAscii = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const consultas = [
    `"${nomeAscii}" Piaui cidade`,
    `${nomeAscii} Piaui`,
    `"${nome}" Piauí`,
    `${nome} Piauí praça OR centro`,
  ]

  for (const query of consultas) {
    try {
      const ddg = await buscarDuckDuckGoImagens(query, nome)
      if (ddg?.url) return ddg
    } catch {
      /* tenta Bing */
    }
    try {
      const bing = await buscarBingImagens(query, nome)
      if (bing?.url) return bing
    } catch {
      /* próxima consulta */
    }
  }

  return null
}

type WikiSummaryData = {
  type?: string
  title?: string
  originalimage?: { source?: string }
  thumbnail?: { source?: string }
  content_urls?: { desktop?: { page?: string } }
}

async function fetchWikiSummary(titulo: string): Promise<WikiSummaryData | null> {
  try {
    const res = await fetch(`${WIKI_SUMMARY}/${encodeURIComponent(titulo)}`, {
      headers: wikiHeaders(),
      next: { revalidate: 86400 },
    })
    if (!res.ok) return null
    return (await res.json()) as WikiSummaryData
  } catch {
    return null
  }
}

async function urlsArquivosCommons(titulosArquivo: string[]): Promise<string[]> {
  const limpos = titulosArquivo
    .map((t) => t.replace(/^Ficheiro:/i, 'File:').replace(/^Arquivo:/i, 'File:'))
    .filter((t) => t.startsWith('File:') && !pareceMapaOuBrasao(t))
    .slice(0, 8)
  if (limpos.length === 0) return []

  const params = new URLSearchParams({
    action: 'query',
    titles: limpos.join('|'),
    prop: 'imageinfo',
    iiprop: 'url',
    format: 'json',
    origin: '*',
  })
  try {
    const res = await fetch(`${COMMONS_API}?${params.toString()}`, {
      headers: wikiHeaders(),
      next: { revalidate: 86400 },
    })
    if (!res.ok) return []
    const data = (await res.json()) as {
      query?: { pages?: Record<string, { imageinfo?: Array<{ url?: string }> }> }
    }
    const urls: string[] = []
    for (const page of Object.values(data.query?.pages ?? {})) {
      const url = page.imageinfo?.[0]?.url
      if (url && urlPareceImagem(url) && !pareceMapaOuBrasao(url)) urls.push(url)
    }
    return urls
  } catch {
    return []
  }
}

async function imagensDaPaginaWikipedia(titulo: string): Promise<string[]> {
  const params = new URLSearchParams({
    action: 'query',
    titles: titulo,
    prop: 'images',
    imlimit: '30',
    format: 'json',
    origin: '*',
  })
  try {
    const res = await fetch(`${WIKI_API}?${params.toString()}`, {
      headers: wikiHeaders(),
      next: { revalidate: 86400 },
    })
    if (!res.ok) return []
    const data = (await res.json()) as {
      query?: { pages?: Record<string, { images?: Array<{ title?: string }> }> }
    }
    const titles: string[] = []
    for (const page of Object.values(data.query?.pages ?? {})) {
      for (const img of page.images ?? []) {
        if (img.title) titles.push(img.title)
      }
    }
    return urlsArquivosCommons(titles)
  } catch {
    return []
  }
}

async function summaryWikipedia(titulo: string): Promise<MunicipioImagemResultado | null> {
  const data = await fetchWikiSummary(titulo)
  if (!data || data.type === 'disambiguation') return null

  const pageUrl =
    data.content_urls?.desktop?.page ??
    `https://pt.wikipedia.org/wiki/${encodeURIComponent(data.title ?? titulo)}`
  const pageTitle = data.title ?? titulo
  const thumb = data.originalimage?.source || data.thumbnail?.source
  const thumbEhMapa = Boolean(thumb && pareceMapaOuBrasao(`${pageTitle} ${thumb}`))

  // Preferência: foto real (não mapa/brasão) no summary.
  if (thumb && !thumbEhMapa) {
    return {
      url: normalizarUrlImagemMunicipio(thumb),
      fonte: 'wikipedia',
      titulo: pageTitle,
      contexto: pageUrl,
    }
  }

  // Imagens da página (exclui mapa/brasão) — muitas cidades pequenas só têm locator.
  const extras = await imagensDaPaginaWikipedia(pageTitle)
  if (extras[0]) {
    return {
      url: normalizarUrlImagemMunicipio(extras[0]),
      fonte: 'wikipedia',
      titulo: pageTitle,
      contexto: pageUrl,
    }
  }

  // Não usa mapa-locator como “foto” — só referência Wikipedia para o crédito.
  return {
    url: null,
    fonte: 'wikipedia',
    titulo: pageTitle,
    contexto: pageUrl,
    semFoto: true,
  }
}

async function buscarTitulosWikipedia(municipio: string): Promise<string[]> {
  const termos = Array.from(
    new Set([municipio, `${municipio} Piauí`, `${municipio} (Piauí)`]),
  )
  const achados: string[] = []

  for (const termo of termos) {
    // list=search tolera capitalização ("Buriti Dos Lopes" → "Buriti dos Lopes")
    const searchParams = new URLSearchParams({
      action: 'query',
      list: 'search',
      srsearch: termo,
      srlimit: '8',
      srnamespace: '0',
      format: 'json',
      origin: '*',
    })
    try {
      const res = await fetch(`${WIKI_API}?${searchParams.toString()}`, {
        headers: wikiHeaders(),
        next: { revalidate: 86400 },
      })
      if (res.ok) {
        const data = (await res.json()) as {
          query?: { search?: Array<{ title?: string }> }
        }
        for (const item of data.query?.search ?? []) {
          if (item.title && !achados.includes(item.title)) achados.push(item.title)
        }
      }
    } catch {
      /* tenta próximo */
    }

    const openParams = new URLSearchParams({
      action: 'opensearch',
      search: termo,
      limit: '6',
      namespace: '0',
      format: 'json',
      origin: '*',
    })
    try {
      const res = await fetch(`${WIKI_API}?${openParams.toString()}`, {
        headers: wikiHeaders(),
        next: { revalidate: 86400 },
      })
      if (!res.ok) continue
      const data = (await res.json()) as unknown
      if (!Array.isArray(data) || !Array.isArray(data[1])) continue
      for (const t of data[1] as unknown[]) {
        if (typeof t === 'string' && !achados.includes(t)) achados.push(t)
      }
    } catch {
      /* ignore */
    }
  }

  return achados
}

async function buscarCommonsImagem(municipio: string): Promise<MunicipioImagemResultado | null> {
  const consultas = [`${municipio} Piauí`, `"${municipio}"`, `${municipio} Brazil`]
  for (const srsearch of consultas) {
    const params = new URLSearchParams({
      action: 'query',
      list: 'search',
      srsearch,
      srnamespace: '6',
      srlimit: '12',
      format: 'json',
      origin: '*',
    })
    try {
      const res = await fetch(`${COMMONS_API}?${params.toString()}`, {
        headers: wikiHeaders(),
        next: { revalidate: 86400 },
      })
      if (!res.ok) continue
      const data = (await res.json()) as {
        query?: { search?: Array<{ title?: string }> }
      }
      const titles = (data.query?.search ?? [])
        .map((item) => item.title)
        .filter((t): t is string => Boolean(t))
      const urls = await urlsArquivosCommons(titles)
      if (!urls[0]) continue
      return {
        url: normalizarUrlImagemMunicipio(urls[0]),
        fonte: 'commons',
        titulo: municipio,
        contexto: `https://commons.wikimedia.org/wiki/Special:Search?search=${encodeURIComponent(srsearch)}`,
      }
    } catch {
      /* tenta próxima consulta */
    }
  }
  return null
}

async function buscarWikipediaImagem(municipio: string): Promise<MunicipioImagemResultado | null> {
  const wikiNome = normalizarNomeMunicipioImagem(municipio)
  const candidatos = [
    wikiNome,
    `${wikiNome} (Piauí)`,
    `${wikiNome}, Piauí`,
  ]

  let referenciaSemFoto: MunicipioImagemResultado | null = null

  for (const titulo of candidatos) {
    const hit = await summaryWikipedia(titulo)
    if (!hit) continue
    if (hit.url) return hit
    if (hit.semFoto) referenciaSemFoto = hit
  }

  const sugeridos = await buscarTitulosWikipedia(wikiNome)
  const nomeNorm = cacheKey(wikiNome)
  const preferidos = sugeridos.filter((titulo) => {
    const t = cacheKey(titulo)
    return t.includes(nomeNorm) || nomeNorm.includes(t.replace(/\(.*\)/g, '').trim())
  })
  const restantes = sugeridos.filter((t) => !preferidos.includes(t))

  for (const titulo of [...preferidos, ...restantes]) {
    const hit = await summaryWikipedia(titulo)
    if (!hit) continue
    if (hit.url) return hit
    if (hit.semFoto && !referenciaSemFoto) referenciaSemFoto = hit
  }

  return referenciaSemFoto
}

/** Foto real da cidade; cache em memória por processo. */
export async function buscarImagemMunicipio(municipio: string): Promise<MunicipioImagemResultado | null> {
  const nome = normalizarNomeMunicipioImagem(municipio)
  if (!nome) return null

  const key = cacheKey(nome)
  const hit = cache.get(key)
  if (hit) {
    const ttl = hit.value?.url ? CACHE_TTL_OK_MS : CACHE_TTL_MISS_MS
    if (Date.now() - hit.at < ttl) return hit.value
  }

  let resultado: MunicipioImagemResultado | null = null

  // 1) Busca web de imagens (DuckDuckGo/Bing) — fonte principal de foto real da cidade.
  try {
    const web = await buscarWebImagens(nome)
    if (web?.url) resultado = web
  } catch {
    resultado = null
  }

  // 2) Google CSE (só se a API estiver habilitada no projeto Cloud).
  if (!resultado?.url) {
    const consultasGoogle: Array<{ q: string; fonte: 'google_prefeitura' | 'google_cidade' }> = [
      { q: `${nome} Piauí`, fonte: 'google_cidade' },
      { q: `${nome} Piauí praça OR centro OR cidade -mapa -brasão`, fonte: 'google_cidade' },
      { q: `Prefeitura Municipal de ${nome} Piauí`, fonte: 'google_prefeitura' },
    ]
    for (const { q, fonte } of consultasGoogle) {
      if (resultado?.url) break
      try {
        const hitGoogle = await buscarGoogleImagens(q, fonte)
        if (hitGoogle?.url && (await urlImagemAcessivel(hitGoogle.url))) {
          resultado = { ...hitGoogle, candidatos: [hitGoogle.url] }
        }
      } catch {
        /* tenta próxima */
      }
    }
  }

  // 3) Wikimedia Commons (foto, não mapa).
  if (!resultado?.url) {
    try {
      const commons = await buscarCommonsImagem(nome)
      if (commons?.url && (await urlImagemAcessivel(commons.url))) {
        resultado = { ...commons, candidatos: [commons.url] }
      }
    } catch {
      /* keep previous */
    }
  }

  // 4) Wikipedia: foto real se houver; senão só crédito/referência (sem mapa-locator).
  if (!resultado?.url) {
    const wiki = await buscarWikipediaImagem(nome)
    if (wiki?.url && (await urlImagemAcessivel(wiki.url))) {
      resultado = { ...wiki, candidatos: [wiki.url] }
    } else if (wiki && !resultado) {
      resultado = { ...wiki, url: null, semFoto: true }
    } else if (wiki && (wiki.semFoto || wiki.contexto) && resultado && !resultado.contexto) {
      resultado = {
        ...resultado,
        titulo: wiki.titulo ?? resultado.titulo,
        contexto: wiki.contexto ?? resultado.contexto,
        semFoto: Boolean(wiki.semFoto) || !resultado.url,
        fonte: resultado.fonte,
      }
    }
  }

  if (resultado?.url && !resultado.candidatos?.length) {
    resultado = { ...resultado, candidatos: [resultado.url] }
  }

  cache.set(key, { at: Date.now(), value: resultado })
  return resultado
}
