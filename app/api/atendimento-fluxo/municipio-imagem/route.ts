import { NextRequest, NextResponse } from 'next/server'
import { requireRouteUser } from '@/lib/supabase/route-auth'
import { buscarImagemMunicipio } from '@/lib/municipio-imagem-cidade'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

/** Foto real do município (Google Imagens / Wikipedia) para a etapa Boas-vindas. */
export async function GET(request: NextRequest) {
  const auth = await requireRouteUser()
  if (!auth.ok) return auth.response

  const municipio = request.nextUrl.searchParams.get('municipio')?.trim()
  if (!municipio) {
    return NextResponse.json({ error: 'Informe municipio' }, { status: 400 })
  }

  try {
    const imagem = await buscarImagemMunicipio(municipio)
    if (!imagem) {
      return NextResponse.json({
        ok: true,
        encontrada: false,
        municipio,
        url: null,
        fonte: 'fallback',
      })
    }
    return NextResponse.json({
      ok: true,
      encontrada: true,
      municipio,
      ...imagem,
    })
  } catch (error) {
    console.error('[atendimento-fluxo/municipio-imagem]', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erro ao buscar imagem do município' },
      { status: 500 },
    )
  }
}
