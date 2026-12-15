import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'
export const maxDuration = 20

const WEB_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'

const TIPOS_OK = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])

function hostPrivado(hostname: string): boolean {
  const h = hostname.toLowerCase()
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true
  if (h === '::1' || h === '0.0.0.0') return true
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) return true
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true
  return false
}

/**
 * Proxy público same-origin para a foto da cidade.
 * Sem requireRouteUser: <img> não manda Authorization e a falha silenciosa
 * era a causa de “Busca de imagens” sem foto. SSRF bloqueia hosts privados.
 */
export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('u')?.trim()
  if (!raw) {
    return NextResponse.json({ error: 'Informe u' }, { status: 400 })
  }

  let alvo: URL
  try {
    alvo = new URL(raw)
  } catch {
    return NextResponse.json({ error: 'URL inválida' }, { status: 400 })
  }

  if (!/^https?:$/i.test(alvo.protocol) || hostPrivado(alvo.hostname)) {
    return NextResponse.json({ error: 'URL não permitida' }, { status: 400 })
  }

  try {
    const upstream = await fetch(alvo.toString(), {
      headers: {
        Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
        'User-Agent': WEB_UA,
        Referer: `${alvo.protocol}//${alvo.host}/`,
      },
      cache: 'force-cache',
      next: { revalidate: 86400 },
      redirect: 'follow',
      signal: AbortSignal.timeout(12_000),
    })

    if (!upstream.ok) {
      return NextResponse.json({ error: `Upstream ${upstream.status}` }, { status: 502 })
    }

    const contentType =
      (upstream.headers.get('content-type') || 'image/jpeg').split(';')[0]?.trim().toLowerCase() ||
      'image/jpeg'
    if (!TIPOS_OK.has(contentType) && !contentType.startsWith('image/')) {
      return NextResponse.json({ error: 'Resposta não é imagem' }, { status: 502 })
    }

    const bytes = await upstream.arrayBuffer()
    if (bytes.byteLength < 1500) {
      return NextResponse.json({ error: 'Imagem vazia' }, { status: 502 })
    }

    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType.startsWith('image/') ? contentType : 'image/jpeg',
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    })
  } catch (error) {
    console.error('[municipio-imagem/arquivo]', error)
    return NextResponse.json({ error: 'Falha ao buscar imagem' }, { status: 502 })
  }
}
