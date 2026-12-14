import { NextRequest, NextResponse } from 'next/server'
import { requireRouteUser } from '@/lib/supabase/route-auth'

export const dynamic = 'force-dynamic'
export const maxDuration = 20

const WEB_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'

const TIPOS_OK = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])

/** Proxy same-origin para fotos externas (evita hotlink / referrer bloqueado no <img>). */
export async function GET(request: NextRequest) {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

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

  if (!/^https?:$/i.test(alvo.protocol)) {
    return NextResponse.json({ error: 'Protocolo não permitido' }, { status: 400 })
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
    })

    if (!upstream.ok) {
      return NextResponse.json({ error: `Upstream ${upstream.status}` }, { status: 502 })
    }

    const contentType = (upstream.headers.get('content-type') || 'image/jpeg').split(';')[0]?.trim() || 'image/jpeg'
    if (!TIPOS_OK.has(contentType) && !contentType.startsWith('image/')) {
      return NextResponse.json({ error: 'Resposta não é imagem' }, { status: 502 })
    }

    const bytes = await upstream.arrayBuffer()
    return new NextResponse(bytes, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800',
      },
    })
  } catch (error) {
    console.error('[municipio-imagem/arquivo]', error)
    return NextResponse.json({ error: 'Falha ao buscar imagem' }, { status: 502 })
  }
}
